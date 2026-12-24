import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SportsScoreIcon from '@mui/icons-material/SportsScore';
import RestartAltIcon from '@mui/icons-material/RestartAlt';

interface SnookerModeProps {
  open: boolean;
  onClose: () => void;
}

type ScoreSlot = 'top' | 'bottom';
type SnookerAction = {
  type: 'red' | 'colour' | 'miss' | 'foul' | 'foul_colour' | 'foul_red' | 'reset';
  slot?: ScoreSlot;
  colour?: string;
};

interface SnookerState {
  top: number;
  bottom: number;
  colours_enabled: Record<string, boolean>;
  red_enabled: boolean;
  red_count: number;
}

const COLOURS = [
  { key: 'yellow', label: 'Yellow', value: 2, color: '#F6C945', text: '#25210f' },
  { key: 'green', label: 'Green', value: 3, color: '#31845A', text: '#fff' },
  { key: 'brown', label: 'Brown', value: 4, color: '#8C5A3C', text: '#fff' },
  { key: 'blue', label: 'Blue', value: 5, color: '#397BC1', text: '#fff' },
  { key: 'pink', label: 'Pink', value: 6, color: '#D96F9F', text: '#fff' },
  { key: 'black', label: 'Black', value: 7, color: '#292929', text: '#fff' }
];

const initialState: SnookerState = {
  top: 0,
  bottom: 0,
  colours_enabled: Object.fromEntries(COLOURS.map(({ key }) => [key, false])),
  red_enabled: true,
  red_count: 15
};

const SnookerMode: React.FC<SnookerModeProps> = ({ open, onClose }) => {
  const [selectedSlot, setSelectedSlot] = useState<ScoreSlot>('top');
  const [playerNames, setPlayerNames] = useState({ top: 'Player 1', bottom: 'Player 2' });
  const [game, setGame] = useState<SnookerState>(initialState);
  const [loading, setLoading] = useState(true);
  const [actionPending, setActionPending] = useState(false);
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const requestId = useRef(0);
  const pendingRef = useRef(false);

  const applyState = (state: SnookerState) => {
    setGame({
      top: state.top,
      bottom: state.bottom,
      colours_enabled: state.colours_enabled,
      red_enabled: state.red_enabled,
      red_count: state.red_count
    });
  };

  const fetchState = useCallback(async () => {
    const currentRequest = ++requestId.current;
    try {
      const token = localStorage.getItem('shed-tournament-token');
      const response = await fetch('/shedapi/snooker/state', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Could not load the current frame.');
      const state: SnookerState = await response.json();
      if (currentRequest === requestId.current) {
        applyState(state);
        setError('');
      }
    } catch {
      if (currentRequest === requestId.current) setError('Unable to reach the scorer. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const sendAction = useCallback(async (action: SnookerAction) => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setActionPending(true);
    const currentRequest = ++requestId.current;
    try {
      const token = localStorage.getItem('shed-tournament-token');
      const response = await fetch('/shedapi/snooker/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(action)
      });
      if (!response.ok) throw new Error('The score could not be updated.');
      const state: SnookerState = await response.json();
      if (currentRequest === requestId.current) {
        applyState(state);
        setError('');
        setConfirmReset(false);
        if (action.type === 'reset') {
          setSelectedSlot('top');
        } else if (action.type === 'miss' || action.type.startsWith('foul')) {
          setSelectedSlot(action.slot === 'top' ? 'bottom' : 'top');
        }
      }
    } catch {
      setError('The score could not be updated. Check your connection and try again.');
    } finally {
      pendingRef.current = false;
      setActionPending(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    void fetchState();
    const id = window.setInterval(() => {
      if (!pendingRef.current) void fetchState();
    }, 5000);
    return () => clearInterval(id);
  }, [open, fetchState]);

  const anyColourEnabled = Object.values(game.colours_enabled).some(Boolean);
  const otherSlot: ScoreSlot = selectedSlot === 'top' ? 'bottom' : 'top';
  const phaseLabel = anyColourEnabled
    ? 'Colour on'
    : game.red_count > 0
      ? 'Red on'
      : 'Final clearance';
  const phaseHint = anyColourEnabled
    ? 'Choose the colour potted. The next shot is a red.'
    : game.red_count > 0
      ? 'Pot a red, then take a colour.'
      : 'Clear the colours in order: yellow to black.';
  const canScoreRed = game.red_enabled && game.red_count > 0 && !anyColourEnabled;
  const disabled = actionPending || loading;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" PaperProps={{ sx: { borderRadius: 4, overflow: 'hidden' } }}>
      <Box sx={{ bgcolor: '#0d3a2a', color: 'white', px: { xs: 2, sm: 3 }, py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <SportsScoreIcon sx={{ fontSize: 30, color: '#b8e3c9' }} />
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.15 }}>Snooker scorer</Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,.72)' }}>Live frame scoreboard</Typography>
            </Box>
          </Box>
          <IconButton onClick={onClose} aria-label="Close snooker mode" sx={{ color: 'white' }}>
            <CloseIcon />
          </IconButton>
        </Box>
      </Box>

      <DialogContent sx={{ p: { xs: 2, sm: 3 }, bgcolor: '#f4f7f4' }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr' }, gap: 1.5, mb: 2 }}>
          {(['top', 'bottom'] as const).map(slot => (
            <Paper
              key={slot}
              elevation={selectedSlot === slot ? 4 : 0}
              sx={{
                textAlign: 'left', p: { xs: 1.5, sm: 2 }, borderRadius: 3, border: '2px solid',
                borderColor: selectedSlot === slot ? '#16804a' : 'divider', cursor: 'pointer',
                bgcolor: selectedSlot === slot ? '#edf8f0' : 'background.paper',
                transition: 'border-color .15s ease, transform .15s ease',
                '&:hover': { borderColor: '#16804a', transform: 'translateY(-1px)' }
              }}
            >
              <TextField
                value={playerNames[slot]}
                onChange={event => setPlayerNames(names => ({ ...names, [slot]: event.target.value }))}
                onClick={event => event.stopPropagation()}
                onKeyDown={event => event.stopPropagation()}
                variant="standard"
                inputProps={{ 'aria-label': `${slot} player name`, maxLength: 20 }}
                sx={{ maxWidth: '100%', '& input': { fontSize: 14, fontWeight: 700 } }}
              />
              <Button
                fullWidth
                onClick={() => setSelectedSlot(slot)}
                aria-pressed={selectedSlot === slot}
                sx={{ display: 'block', textAlign: 'left', textTransform: 'none', color: 'text.primary', p: 0, mt: 0.5, '&:hover': { bgcolor: 'transparent' } }}
              >
                <Typography sx={{ fontSize: { xs: 42, sm: 58 }, fontWeight: 800, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
                  {game[slot]}
                </Typography>
                <Typography variant="caption" sx={{ color: selectedSlot === slot ? '#16804a' : 'text.secondary', fontWeight: 700 }}>
                  {selectedSlot === slot ? 'AT THE TABLE' : 'TAP SCORE TO SELECT'}
                </Typography>
              </Button>
            </Paper>
          ))}
        </Box>

        <Paper elevation={0} sx={{ p: 2, mb: 2, borderRadius: 3, bgcolor: '#e8f1eb', border: '1px solid #d5e5da' }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} justifyContent="space-between">
            <Box>
              <Typography variant="overline" sx={{ color: '#397151', fontWeight: 800, lineHeight: 1.2 }}>CURRENT PHASE</Typography>
              <Typography variant="h6" sx={{ color: '#123d2b', fontWeight: 800 }}>{phaseLabel}</Typography>
              <Typography variant="body2" color="text.secondary">{phaseHint}</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, alignSelf: { xs: 'flex-start', sm: 'center' }, px: 1.5, py: 1, borderRadius: 2, bgcolor: 'white' }}>
              <Box sx={{ width: 13, height: 13, borderRadius: '50%', bgcolor: '#b3262d', boxShadow: 'inset 0 1px 2px #ffffff80' }} />
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{game.red_count} reds left</Typography>
            </Box>
          </Stack>
        </Paper>

        <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>Pot a ball</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(3, 1fr)', sm: 'repeat(7, 1fr)' }, gap: 1, mb: 2 }}>
          <Button
            variant="contained"
            disabled={disabled || !canScoreRed}
            onClick={() => void sendAction({ type: 'red', slot: selectedSlot })}
            sx={{ minHeight: 76, flexDirection: 'column', borderRadius: 2.5, bgcolor: '#b3262d', '&:hover': { bgcolor: '#8f1d23' }, '&.Mui-disabled': { bgcolor: '#e2c6c7', color: '#fff' } }}
          >
            <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1 }}>+1</Typography>
            <Typography variant="caption">Red</Typography>
          </Button>
          {COLOURS.map(colour => {
            const enabled = Boolean(game.colours_enabled[colour.key]);
            return (
              <Button
                key={colour.key}
                variant="contained"
                disabled={disabled || !enabled}
                onClick={() => void sendAction({ type: 'colour', slot: selectedSlot, colour: colour.key })}
                sx={{ minHeight: 76, px: 0.5, flexDirection: 'column', borderRadius: 2.5, bgcolor: colour.color, color: colour.text, '&:hover': { bgcolor: colour.color, filter: 'brightness(.92)' }, '&.Mui-disabled': { bgcolor: '#e2e5e3', color: '#a5aca7' } }}
              >
                <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1 }}>+{colour.value}</Typography>
                <Typography variant="caption">{colour.label}</Typography>
              </Button>
            );
          })}
        </Box>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: confirmReset ? 1 : 2 }}>
          <Button
            fullWidth
            variant="outlined"
            disabled={disabled || (!anyColourEnabled && game.red_count === 0)}
            onClick={() => void sendAction({ type: 'miss', slot: selectedSlot })}
            sx={{ minHeight: 44, borderRadius: 2, fontWeight: 700 }}
          >
            Miss — end this visit
          </Button>
          <Button
            fullWidth
            variant="outlined"
            color="error"
            disabled={disabled || confirmReset}
            onClick={() => setConfirmReset(true)}
            startIcon={<RestartAltIcon />}
            sx={{ minHeight: 44, borderRadius: 2, fontWeight: 700 }}
          >
            Reset frame
          </Button>
        </Stack>
        {confirmReset && (
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <Button fullWidth color="error" variant="contained" disabled={disabled} onClick={() => void sendAction({ type: 'reset' })}>Confirm reset</Button>
            <Button fullWidth disabled={disabled} onClick={() => setConfirmReset(false)}>Cancel</Button>
          </Stack>
        )}

        <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: '1px solid #ead8d8', bgcolor: '#fffafa' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>Foul</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
            Foul by {playerNames[selectedSlot] || (selectedSlot === 'top' ? 'Player 1' : 'Player 2')} — points go to {playerNames[otherSlot] || (otherSlot === 'top' ? 'Player 1' : 'Player 2')}.
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <Button size="small" variant="contained" color="error" disabled={disabled} onClick={() => void sendAction({ type: 'foul', slot: selectedSlot })}>
              Foul · +4
            </Button>
            <Button size="small" variant="outlined" color="error" disabled={disabled || game.red_count === 0} onClick={() => void sendAction({ type: 'foul_red', slot: selectedSlot })}>
              Red potted · +4
            </Button>
            {COLOURS.map(colour => (
              <Button key={colour.key} size="small" variant="outlined" color="error" disabled={disabled} onClick={() => void sendAction({ type: 'foul_colour', slot: selectedSlot, colour: colour.key })}>
                {colour.label} · +{Math.max(4, colour.value)}
              </Button>
            ))}
          </Stack>
        </Paper>

        {(loading || actionPending) && (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, mt: 2, color: 'text.secondary' }}>
            <CircularProgress size={16} />
            <Typography variant="caption">{loading ? 'Loading frame…' : 'Updating score…'}</Typography>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SnookerMode;
