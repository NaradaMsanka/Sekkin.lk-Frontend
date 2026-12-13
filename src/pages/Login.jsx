import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { getLoginReturn, setSessionToken } from '../services/checkoutAuth';
import {
  Box, Container, Card, CardContent, TextField, Button,
  Typography, InputAdornment, IconButton, Alert, Divider
} from "@mui/material";
import {
  Email, Lock, Visibility, VisibilityOff, Login as LoginIcon
} from "@mui/icons-material";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://sekkin-lk-backend.onrender.com';

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        const data = await res.json();
        setSessionToken(data.token);
        const destination = getLoginReturn(location.state);
        navigate(destination.to, { replace: true, state: destination.state });
      } else {
        setError("Invalid email or password. Please try again.");
      }
    } catch {
      setError("Connection failed. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{
      minHeight: '90vh', display: 'flex', alignItems: 'center',
      background: 'linear-gradient(135deg, #FDF0F4 0%, #F5E6EA 100%)'
    }}>
      <Container maxWidth="sm">
        <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
          {/* Top gradient bar */}
          <Box sx={{ height: 6, background: 'linear-gradient(90deg, #B5385C, #C9956A)' }} />

          <CardContent sx={{ p: { xs: 3, sm: 5 } }}>
            {/* Logo */}
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 3 }}>
              <Box
                component="img"
                src="/logo.png"
                alt="Sekkin.lk"
                sx={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  border: '2px solid #C9956A',
                  p: 0.3,
                  bgcolor: '#000000',
                  boxShadow: '0 4px 14px rgba(201,149,106,0.25)',
                  mb: 1.5,
                }}
              />
              <Typography variant="h5" color="primary.main" sx={{ fontWeight: 800 }}>
                Sekkin<span style={{ color: '#C9956A' }}>.lk</span>
              </Typography>
              <Typography variant="caption" sx={{ color: '#8c7568', letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 600 }}>
                Beauty • Elegance • Confidence
              </Typography>
            </Box>

            <Typography variant="h4" align="center" sx={{ fontWeight: 700, mb: 0.5 }}>Welcome Back</Typography>
            <Typography variant="body2" color="text.secondary" align="center" sx={{ mb: 4 }}>
              Sign in to continue your beauty journey
            </Typography>

            {error && <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>{error}</Alert>}
            {location.state?.loginRequired && <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }}>Please sign in to place your order. You can continue checkout after signing in.</Alert>}
            {location.state?.passwordReset && <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>Your password has been reset. Sign in with your new password.</Alert>}

            <Box component="form" onSubmit={handleLogin}>
              <TextField fullWidth label="Email Address" type="email" required
                value={email} onChange={e => setEmail(e.target.value)}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Email color="primary" /></InputAdornment> } }}
                sx={{ mb: 2.5 }} />

              <TextField fullWidth label="Password" type={showPass ? 'text' : 'password'} required
                value={password} onChange={e => setPassword(e.target.value)}
                slotProps={{ input: {
                  startAdornment: <InputAdornment position="start"><Lock color="primary" /></InputAdornment>,
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton aria-label={showPass ? 'Hide password' : 'Show password'} onClick={() => setShowPass(v => !v)} edge="end">
                        {showPass ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  )
                } }}
                sx={{ mb: 1 }} />

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2.5 }}>
                <Button component={Link} to="/forgot-password" size="small" sx={{ fontSize: '0.875rem' }}>Forgot password?</Button>
              </Box>

              <Button fullWidth type="submit" variant="contained" size="large"
                disabled={loading} startIcon={<LoginIcon />}
                sx={{ py: 1.5, fontSize: '1rem', mb: 2 }}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </Box>

            <Divider sx={{ my: 2 }}><Typography variant="caption" color="text.secondary">New here?</Typography></Divider>

            <Button fullWidth variant="outlined" color="primary" component={Link} to="/register" state={location.state} size="large">
              Create an Account
            </Button>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
