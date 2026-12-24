import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControlLabel, IconButton, Stack, Switch,
  TextField, Tooltip, Typography,
} from '@mui/material';
import {
  Add, ArrowDownward, ArrowUpward, DeleteOutlined, EditOutlined, UploadOutlined,
} from '@mui/icons-material';
import api, { resolveImageUrl } from '../../services/api';

const blank = { title: '', imageUrl: '', mobileImageUrl: '', altText: '', active: true };

export default function AdminBanners({ refreshKey }) {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editorError, setEditorError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [moving, setMoving] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/api/admin/banners', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          if (!Array.isArray(data)) throw new Error('Invalid banner response');
          setBanners(data);
          setError('');
          setLoadFailed(false);
        }
      })
      .catch(() => { if (!controller.signal.aborted) { setLoadFailed(true); setError('Could not load homepage banners. Check the admin session and API, then refresh.'); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refreshKey]);

  const openEditor = banner => {
    setEditing(banner || { id: null });
    setDraft(banner ? {
      title: banner.title || '', imageUrl: banner.imageUrl || '',
      mobileImageUrl: banner.mobileImageUrl || '', altText: banner.altText || '',
      active: banner.active !== false,
    } : { ...blank });
    setEditorError('');
    setNotice('');
  };

  const upload = async (file, field) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 15 * 1024 * 1024) {
      setEditorError('Choose a JPEG, PNG, WebP or GIF image up to 15 MB.');
      return;
    }
    setUploading(field);
    setEditorError('');
    try {
      const body = new FormData();
      body.append('file', file);
      const { data } = await api.post('/api/admin/banners/upload', body, {
        headers: { 'Content-Type': undefined }, timeout: 120000,
      });
      if (!data?.url?.startsWith('https://res.cloudinary.com/')) throw new Error('Invalid upload result');
      setDraft(current => ({ ...current, [field]: data.url }));
    } catch (failed) {
      setEditorError(failed.response?.data?.error || (failed.response?.status === 401 || failed.response?.status === 403
        ? 'Please sign in again with an administrator account to upload banners.'
        : 'Image upload failed. Check the file and try again.'));
    } finally {
      setUploading('');
    }
  };

  const save = async event => {
    event.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    setEditorError('');
    try {
      const { data } = editing.id
        ? await api.put(`/api/admin/banners/${editing.id}`, draft)
        : await api.post('/api/admin/banners', draft);
      setBanners(current => editing.id
        ? current.map(banner => banner.id === data.id ? data : banner)
        : [...current, data]);
      setLoadFailed(false);
      setError('');
      setEditing(null);
      setNotice(editing.id ? 'Banner updated.' : 'Banner added.');
    } catch (failed) {
      setEditorError(failed.response?.status === 400
        ? 'Check the title, description and image URL, then try again.'
        : 'Could not save the banner. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting || saving) return;
    setSaving(true);
    setError('');
    try {
      await api.delete(`/api/admin/banners/${deleting.id}`);
      setBanners(current => current.filter(banner => banner.id !== deleting.id));
      setDeleting(null);
      setNotice('Banner removed.');
    } catch {
      setError('Could not remove the banner. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const move = async (banner, direction) => {
    if (moving) return;
    setMoving(banner.id);
    setError('');
    try {
      const { data } = await api.post(`/api/admin/banners/${banner.id}/move`, null, { params: { direction } });
      if (!Array.isArray(data)) throw new Error('Invalid banner order');
      setBanners(data);
    } catch {
      setError('Could not change the banner order. Please try again.');
    } finally {
      setMoving(null);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Card sx={{ p: { xs: 2, sm: 3 }, border: '1px solid #E8EBEF', borderRadius: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6" fontWeight={600}>Homepage banners</Typography>
            <Typography variant="body2" color="text.secondary">Active banners appear above the collection and advance every 3 seconds. Add as many as you need.</Typography>
          </Box>
          <Button variant="contained" startIcon={<Add />} onClick={() => openEditor(null)} sx={{ flexShrink: 0 }}>Add banner</Button>
        </Stack>
      </Card>
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
      {loading ? <CircularProgress aria-label="Loading banners" /> : loadFailed ? null : banners.length === 0 ? (
        <Alert severity="info">No banners have been added yet. Add one to show it on the homepage.</Alert>
      ) : (
        <Stack spacing={2}>
          {banners.map((banner, index) => (
            <Card key={banner.id} sx={{ p: { xs: 1.5, sm: 2 }, border: '1px solid #E8EBEF', borderRadius: 2 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'center' }}>
                <Box component="img" src={resolveImageUrl(banner.imageUrl)} alt="" sx={{ width: { xs: '100%', sm: 210 }, aspectRatio: '2060 / 763', objectFit: 'contain', bgcolor: '#F4F0ED', borderRadius: 1, flexShrink: 0 }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                    <Typography fontWeight={600}>{banner.title}</Typography>
                    <Chip size="small" color={banner.active ? 'success' : 'default'} label={banner.active ? 'Visible' : 'Hidden'} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{banner.altText}</Typography>
                  {banner.mobileImageUrl && <Typography variant="caption" color="text.secondary">Mobile image added</Typography>}
                </Box>
                <Stack direction="row" alignItems="center" justifyContent={{ xs: 'flex-end', sm: 'flex-start' }}>
                  <Tooltip title="Move up"><span><IconButton aria-label={`Move ${banner.title} up`} disabled={index === 0 || Boolean(moving)} onClick={() => move(banner, 'up')}><ArrowUpward /></IconButton></span></Tooltip>
                  <Tooltip title="Move down"><span><IconButton aria-label={`Move ${banner.title} down`} disabled={index === banners.length - 1 || Boolean(moving)} onClick={() => move(banner, 'down')}><ArrowDownward /></IconButton></span></Tooltip>
                  <Tooltip title="Edit"><IconButton aria-label={`Edit ${banner.title}`} onClick={() => openEditor(banner)}><EditOutlined /></IconButton></Tooltip>
                  <Tooltip title="Remove"><IconButton aria-label={`Remove ${banner.title}`} color="error" onClick={() => setDeleting(banner)}><DeleteOutlined /></IconButton></Tooltip>
                </Stack>
              </Stack>
            </Card>
          ))}
        </Stack>
      )}

      <Dialog open={Boolean(editing)} onClose={saving || uploading ? undefined : () => setEditing(null)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={save}>
          <DialogTitle>{editing?.id ? 'Edit banner' : 'Add banner'}</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2.25} sx={{ pt: 0.5 }}>
              {editorError && <Alert severity="error" onClose={() => setEditorError('')}>{editorError}</Alert>}
              <TextField label="Banner name" value={draft.title} onChange={event => setDraft(current => ({ ...current, title: event.target.value }))} required inputProps={{ maxLength: 120 }} helperText="Used in the admin panel only." />
              <TextField label="Image description" value={draft.altText} onChange={event => setDraft(current => ({ ...current, altText: event.target.value }))} required inputProps={{ maxLength: 180 }} helperText="Describe the banner for people using screen readers." />
              <Box>
                <Button component="label" variant="outlined" startIcon={uploading === 'imageUrl' ? <CircularProgress size={16} /> : <UploadOutlined />} disabled={Boolean(uploading) || saving}>
                  Upload desktop banner
                  <input hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={event => { upload(event.target.files?.[0], 'imageUrl'); event.target.value = ''; }} />
                </Button>
                <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.75 }}>Wide images work best. JPEG, PNG, WebP or GIF; maximum 15 MB.</Typography>
              </Box>
              <TextField label="Desktop image URL" value={draft.imageUrl} onChange={event => setDraft(current => ({ ...current, imageUrl: event.target.value }))} required inputProps={{ maxLength: 2048 }} />
              {draft.imageUrl && <Box component="img" src={resolveImageUrl(draft.imageUrl)} alt="Desktop banner preview" sx={{ width: '100%', maxHeight: 180, objectFit: 'contain', bgcolor: '#F4F0ED', borderRadius: 1 }} />}
              <Box>
                <Button component="label" variant="outlined" startIcon={uploading === 'mobileImageUrl' ? <CircularProgress size={16} /> : <UploadOutlined />} disabled={Boolean(uploading) || saving}>
                  Upload mobile banner
                  <input hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={event => { upload(event.target.files?.[0], 'mobileImageUrl'); event.target.value = ''; }} />
                </Button>
                <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.75 }}>Optional. A mobile design makes text easier to read on small screens.</Typography>
              </Box>
              <TextField label="Mobile image URL (optional)" value={draft.mobileImageUrl} onChange={event => setDraft(current => ({ ...current, mobileImageUrl: event.target.value }))} inputProps={{ maxLength: 2048 }} />
              {draft.mobileImageUrl && <Box component="img" src={resolveImageUrl(draft.mobileImageUrl)} alt="Mobile banner preview" sx={{ width: '100%', maxHeight: 180, objectFit: 'contain', bgcolor: '#F4F0ED', borderRadius: 1 }} />}
              {draft.mobileImageUrl && <Button size="small" onClick={() => setDraft(current => ({ ...current, mobileImageUrl: '' }))} sx={{ alignSelf: 'flex-start' }}>Remove mobile image</Button>}
              <FormControlLabel control={<Switch checked={draft.active} onChange={event => setDraft(current => ({ ...current, active: event.target.checked }))} />} label="Show on homepage" />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditing(null)} disabled={saving || Boolean(uploading)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving || Boolean(uploading)}>{saving ? 'Saving…' : 'Save banner'}</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={Boolean(deleting)} onClose={saving ? undefined : () => setDeleting(null)}>
        <DialogTitle>Remove banner?</DialogTitle>
        <DialogContent><Typography variant="body2">“{deleting?.title}” will no longer appear on the homepage.</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)} disabled={saving}>Cancel</Button>
          <Button color="error" onClick={remove} disabled={saving}>Remove</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
