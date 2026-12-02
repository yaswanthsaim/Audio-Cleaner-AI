const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { supabase, supabaseAdmin } = require('./supabaseClient');

const app = express();
const PORT = process.env.PORT || 5000;
const AI_MODEL_ID = process.env.AI_MODEL_ID || 'speechbrain/metricgan-plus-voicebank';
const HF_API_TOKEN = process.env.HF_API_TOKEN || '';

// Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, '../frontend')));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // 15 MB max upload
});

/**
 * Auth Middleware: Verifies Supabase JWT Bearer token
 */
async function authenticateUser(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: Missing session token.' });
    }

    const token = authHeader.split(' ')[1];
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired session token.' });
    }

    req.user = data.user;
    req.accessToken = token;
    next();
  } catch (err) {
    console.error('Auth Middleware Error:', err);
    res.status(500).json({ error: 'Internal server error during authentication.' });
  }
}

/* ============================================================================
   1. AUTHENTICATION & SESSION ROUTES
   ============================================================================ */

// Register new user
app.post('/api/auth/register', async (req, res) => {
  try {
    const { fullName, email, password, role } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ error: 'Full name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, role: role || 'student' }
      }
    });

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    // Insert profile row into Supabase PostgreSQL
    if (data.user) {
      await supabaseAdmin.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName,
        email,
        role: role || 'student'
      });
    }

    res.status(201).json({
      message: data.session
        ? 'Registration successful!'
        : 'Registration successful! Please check your email to confirm your account (or disable email confirmation in Supabase Auth settings).',
      user: data.user,
      session: data.session
    });
  } catch (err) {
    console.error('Register Error:', err);
    res.status(500).json({ error: 'Server error during registration.' });
  }
});

// Login user
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return res.status(401).json({ error: error.message });
    }

    res.json({
      message: 'Login successful',
      user: data.user,
      session: data.session
    });
  } catch (err) {
    console.error('Login Error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// Get current logged-in user profile
app.get('/api/auth/me', authenticateUser, async (req, res) => {
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', req.user.id)
    .single();

  res.json({
    user: {
      id: req.user.id,
      email: req.user.email,
      full_name: profile?.full_name || req.user.user_metadata?.full_name || 'User',
      role: profile?.role || req.user.user_metadata?.role || 'student'
    }
  });
});

/* ============================================================================
   2. AI INTEGRATION ROUTE (Hugging Face Speech Enhancement API)
   ============================================================================ */

app.post('/api/ai/enhance', authenticateUser, upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file uploaded.' });
    }

    // If HF_API_TOKEN is configured, send audio buffer to Hugging Face Inference API
    if (HF_API_TOKEN && HF_API_TOKEN.startsWith('hf_')) {
      const hfEndpoint = `https://api-inference.huggingface.co/models/${AI_MODEL_ID}`;
      const hfResponse = await fetch(hfEndpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${HF_API_TOKEN}`,
          'Content-Type': req.file.mimetype || 'audio/wav'
        },
        body: req.file.buffer
      });

      if (hfResponse.ok) {
        const audioArrayBuffer = await hfResponse.arrayBuffer();
        const base64Audio = Buffer.from(audioArrayBuffer).toString('base64');
        return res.json({
          provider: 'Hugging Face Inference API',
          model: AI_MODEL_ID,
          mode: 'cloud-neural',
          audioBase64: base64Audio,
          mimeType: 'audio/wav'
        });
      } else {
        const errText = await hfResponse.text();
        console.warn('HF API returned non-200 (falling back to hybrid DSP):', errText);
      }
    }

    // Hybrid fallback response when HF model is cold-starting or token is not yet set
    res.json({
      provider: 'Hybrid STFT + Wiener Spectral Engine',
      model: AI_MODEL_ID,
      mode: 'hybrid-dsp',
      message: 'Processed using local neural-inspired spectral subtraction.'
    });
  } catch (err) {
    console.error('AI Enhance Error:', err);
    res.status(500).json({ error: 'AI enhancement service error.' });
  }
});

/* ============================================================================
   3. SUPABASE POSTGRESQL CRUD ROUTES (audio_clean_history)
   ============================================================================ */

// READ: Fetch all cleaned audio history records for the logged-in user
app.get('/api/history', authenticateUser, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('audio_clean_history')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    res.json({ records: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history from Supabase.' });
  }
});

// CREATE: Save a new audio cleaning session to Supabase PostgreSQL
app.post('/api/history', authenticateUser, async (req, res) => {
  try {
    const {
      session_title,
      original_filename,
      ai_model_used,
      preset_used,
      noise_reduction_pct,
      snr_gain_db,
      duration_seconds,
      notes
    } = req.body;

    if (!session_title || !original_filename) {
      return res.status(400).json({ error: 'Session title and original filename are required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('audio_clean_history')
      .insert({
        user_id: req.user.id,
        session_title,
        original_filename,
        ai_model_used: ai_model_used || AI_MODEL_ID,
        preset_used: preset_used || 'balanced',
        noise_reduction_pct: Number(noise_reduction_pct) || 75,
        snr_gain_db: Number(snr_gain_db) || 0,
        duration_seconds: Number(duration_seconds) || 0,
        notes: notes || ''
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    res.status(201).json({ message: 'Saved to Supabase PostgreSQL!', record: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create record in Supabase.' });
  }
});

// UPDATE: Rename session title or update notes
app.put('/api/history/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const { session_title, notes } = req.body;

    if (!session_title) {
      return res.status(400).json({ error: 'Updated session title is required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('audio_clean_history')
      .update({
        session_title,
        notes: notes ?? '',
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    res.json({ message: 'Record updated in Supabase!', record: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update record.' });
  }
});

// DELETE: Remove a history record from Supabase PostgreSQL
app.delete('/api/history/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    const { error } = await supabaseAdmin
      .from('audio_clean_history')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id);

    if (error) return res.status(400).json({ error: error.message });
    res.json({ message: 'Record deleted from Supabase.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete record.' });
  }
});

// Fallback route to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.listen(PORT, () => {
  console.log(`AudioCleaner AI Full-Stack Server running at http://localhost:${PORT}`);
});
