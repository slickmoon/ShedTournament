import React, { useCallback, useEffect, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import {
  Add as AddIcon,
  ArrowBack as ArrowBackIcon,
  CalendarMonth as CalendarMonthIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  LocationOn as LocationOnIcon,
  OpenInNew as OpenInNewIcon
} from '@mui/icons-material';
import { Link } from 'react-router-dom';
import { API_BASE_URL } from '../config.ts';

interface Gig {
  id: number;
  name: string;
  start_date: string;
  end_date: string | null;
  link: string | null;
  gig_type: 'concert' | 'festival' | 'event';
  location: string | null;
  maps_link: string | null;
}

interface GigForm {
  name: string;
  start_date: string;
  end_date: string;
  link: string;
  gig_type: Gig['gig_type'];
  location: string;
  maps_link: string;
}

const emptyForm: GigForm = {
  name: '',
  start_date: '',
  end_date: '',
  link: '',
  gig_type: 'concert',
  location: '',
  maps_link: ''
};

const getHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('shed-tournament-token')}`
});

const formatDate = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
};

const formatGigDate = (gig: Gig) => {
  if (!gig.end_date || gig.end_date === gig.start_date) return formatDate(gig.start_date);
  return `${formatDate(gig.start_date)} – ${formatDate(gig.end_date)}`;
};

const GigCard = ({ gig }: { gig: Gig }) => (
  <Card variant="outlined" sx={{ borderRadius: 3, overflow: 'visible' }}>
    <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', '&:last-child': { pb: 2 } }}>
      <Box sx={{ flexShrink: 0, mt: 0.25, color: 'primary.main' }}>
        <CalendarMonthIcon />
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="overline" color="primary.main" sx={{ fontWeight: 700, letterSpacing: 1 }}>
          {gig.gig_type}
        </Typography>
        <Typography variant="h6" component="h2" sx={{ lineHeight: 1.25, overflowWrap: 'anywhere' }}>
          {gig.name}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>{formatGigDate(gig)}</Typography>
        {(gig.location || gig.maps_link) && (
          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 1 }}>
            <LocationOnIcon fontSize="small" color="action" />
            <Typography variant="body2">
              {gig.location}
              {gig.location && gig.maps_link ? ' · ' : ''}
              {gig.maps_link && <a href={gig.maps_link} target="_blank" rel="noreferrer">View map</a>}
            </Typography>
          </Stack>
        )}
        {gig.link && (
          <Button href={gig.link} target="_blank" rel="noreferrer" size="small" endIcon={<OpenInNewIcon />} sx={{ mt: 1, px: 0 }}>
            Gig details / tickets
          </Button>
        )}
      </Box>
    </CardContent>
  </Card>
);

export default function GigCalendar() {
  const [gigs, setGigs] = useState<Gig[]>([]);
  const [adminGigs, setAdminGigs] = useState<Gig[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminExpanded, setAdminExpanded] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<GigForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Gig | null>(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

  const loadGigs = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/gigs`, { headers: getHeaders() });
      if (!response.ok) throw new Error((await response.json()).detail || 'Could not load gigs');
      setGigs(await response.json());
    } catch (error) {
      setNotice({ message: `Error loading gigs: ${error}`, severity: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAdminGigs = useCallback(async () => {
    setAdminLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/gigs?include_past=true`, { headers: getHeaders() });
      if (!response.ok) throw new Error((await response.json()).detail || 'Could not load gig list');
      setAdminGigs(await response.json());
    } catch (error) {
      setNotice({ message: `Error loading gig list: ${error}`, severity: 'error' });
    } finally {
      setAdminLoading(false);
    }
  }, []);

  useEffect(() => { void loadGigs(); }, [loadGigs]);

  const handleAdminExpand = (expanded: boolean) => {
    setAdminExpanded(expanded);
    if (expanded) void loadAdminGigs();
  };

  const handleAddGig = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.start_date) return;
    if (form.end_date && form.end_date < form.start_date) {
      setNotice({ message: 'The end date must be on or after the start date.', severity: 'error' });
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/gigs`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          name: form.name.trim(),
          start_date: form.start_date,
          end_date: form.end_date || null,
          link: form.link.trim() || null,
          gig_type: form.gig_type,
          location: form.location.trim() || null,
          maps_link: form.maps_link.trim() || null
        })
      });
      if (!response.ok) throw new Error((await response.json()).detail || 'Could not save gig');
      setNotice({ message: 'Gig added to the calendar.', severity: 'success' });
      setAddOpen(false);
      setForm(emptyForm);
      await loadGigs();
      if (adminExpanded) await loadAdminGigs();
    } catch (error) {
      setNotice({ message: `Error adding gig: ${error}`, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGig = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!deleteTarget || !adminPassword) return;
    setDeleting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/gigs/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { ...getHeaders(), 'X-Admin-Password': adminPassword }
      });
      if (!response.ok) throw new Error((await response.json()).detail || 'Could not delete gig');
      setNotice({ message: `${deleteTarget.name} was removed.`, severity: 'success' });
      setDeleteTarget(null);
      setAdminPassword('');
      await loadGigs();
      await loadAdminGigs();
    } catch (error) {
      setNotice({ message: `Error removing gig: ${error}`, severity: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const setField = (field: keyof GigForm, value: string) => setForm(current => ({ ...current, [field]: value }));

  return (
    <Box sx={{ minHeight: '100vh', py: { xs: 3, sm: 5 }, px: 2, background: 'linear-gradient(180deg, #f3f8f4 0%, #fff 360px)' }}>
      <Box sx={{ maxWidth: 760, mx: 'auto' }}>
        <Button component={Link} to="/" startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>Back to Shed</Button>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={2} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="h3" component="h1" sx={{ fontWeight: 800, letterSpacing: -1 }}>Upcoming gigs</Typography>
            <Typography color="text.secondary">A date-ordered list of what’s coming up.</Typography>
          </Box>
          <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={() => setAddOpen(true)} sx={{ borderRadius: 99, px: 3, alignSelf: { xs: 'flex-start', sm: 'auto' } }}>
            Add a gig
          </Button>
        </Stack>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
        ) : gigs.length ? (
          <Stack spacing={1.5}>
            {gigs.map(gig => <GigCard key={gig.id} gig={gig} />)}
          </Stack>
        ) : (
          <Card variant="outlined" sx={{ borderRadius: 3, textAlign: 'center', py: 5, px: 2 }}>
            <CalendarMonthIcon color="action" sx={{ fontSize: 44, mb: 1 }} />
            <Typography variant="h6">No upcoming gigs yet</Typography>
            <Typography color="text.secondary">Add the next one and it’ll appear here.</Typography>
          </Card>
        )}

        <Accordion expanded={adminExpanded} onChange={(_, expanded) => handleAdminExpand(expanded)} sx={{ mt: 4, borderRadius: '12px !important', '&:before': { display: 'none' } }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography sx={{ fontWeight: 700 }}>Admin: manage gigs</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Remove an entry using the admin password. Past gigs are included here.</Typography>
            {adminLoading ? <CircularProgress size={24} /> : adminGigs.length ? (
              <Stack divider={<Divider flexItem />}>
                {adminGigs.map(gig => (
                  <Stack key={gig.id} direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ py: 1 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{gig.name}</Typography>
                      <Typography variant="body2" color="text.secondary">{formatGigDate(gig)} · {gig.gig_type}</Typography>
                    </Box>
                    <Button color="error" startIcon={<DeleteIcon />} onClick={() => setDeleteTarget(gig)}>Remove</Button>
                  </Stack>
                ))}
              </Stack>
            ) : <Typography color="text.secondary">No gigs have been added.</Typography>}
          </AccordionDetails>
        </Accordion>
      </Box>

      <Dialog open={addOpen} onClose={() => !saving && setAddOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={handleAddGig}>
          <DialogTitle>Add a gig</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField autoFocus required label="Gig name" value={form.name} onChange={e => setField('name', e.target.value)} inputProps={{ maxLength: 200 }} />
              <TextField required type="date" label="Start date" value={form.start_date} onChange={e => setField('start_date', e.target.value)} InputLabelProps={{ shrink: true }} />
              <TextField type="date" label="End date (optional)" value={form.end_date} onChange={e => setField('end_date', e.target.value)} InputLabelProps={{ shrink: true }} helperText="Leave blank for a one-day gig." inputProps={{ min: form.start_date || undefined }} />
              <FormControl required>
                <InputLabel id="gig-type-label">Type</InputLabel>
                <Select labelId="gig-type-label" label="Type" value={form.gig_type} onChange={e => setField('gig_type', e.target.value)}>
                  <MenuItem value="concert">Concert</MenuItem>
                  <MenuItem value="festival">Festival</MenuItem>
                  <MenuItem value="event">Event</MenuItem>
                </Select>
              </FormControl>
              <TextField label="Gig or ticket link (optional)" type="url" value={form.link} onChange={e => setField('link', e.target.value)} />
              <TextField label="Location (optional)" value={form.location} onChange={e => setField('location', e.target.value)} inputProps={{ maxLength: 300 }} />
              <TextField label="Google Maps link (optional)" type="url" value={form.maps_link} onChange={e => setField('maps_link', e.target.value)} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setAddOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving} startIcon={saving ? <CircularProgress size={18} /> : <AddIcon />}>Save gig</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onClose={() => !deleting && setDeleteTarget(null)} fullWidth maxWidth="xs">
        <Box component="form" onSubmit={handleDeleteGig}>
          <DialogTitle>Remove gig?</DialogTitle>
          <DialogContent>
            <Typography sx={{ mb: 2 }}>Remove “{deleteTarget?.name}” from the calendar?</Typography>
            <TextField autoFocus required fullWidth type="password" label="Admin password" value={adminPassword} onChange={e => setAdminPassword(e.target.value)} />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>Cancel</Button>
            <Button type="submit" color="error" variant="contained" disabled={deleting} startIcon={deleting ? <CircularProgress size={18} /> : <DeleteIcon />}>Remove gig</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
        {notice ? <Alert severity={notice.severity} onClose={() => setNotice(null)}>{notice.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  );
}
