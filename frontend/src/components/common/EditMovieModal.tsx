import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Grid,
  MenuItem,
  Typography,
  Box,
  IconButton,
  CircularProgress,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import EditNoteIcon from '@mui/icons-material/EditNote';
import FolderSpecialIcon from '@mui/icons-material/FolderSpecial';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { UserMovie } from '../../types/index.js';
import { api } from '../../api/client.js';
import { WatchlistTreeSelect } from './WatchlistTreeSelect.js';

interface EditMovieModalProps {
  open: boolean;
  onClose: () => void;
  movie: UserMovie;
  onUpdated: () => void;
}

export const LANGUAGE_LIST = [
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'French' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ja', name: 'Japanese' },
  { code: 'kn', name: 'Kannada' },
  { code: 'ko', name: 'Korean' },
  { code: 'ml', name: 'Malayalam' },
  { code: 'es', name: 'Spanish' },
  { code: 'ta', name: 'Tamil' },
  { code: 'te', name: 'Telugu' },
];

export const EditMovieModal: React.FC<EditMovieModalProps> = ({ open, onClose, movie, onUpdated }) => {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState(movie?.title || '');
  const [overview, setOverview] = useState(movie?.overview || '');
  const [director, setDirector] = useState(movie?.director || '');
  const [runtime, setRuntime] = useState<number | string>(movie?.runtime || '');
  const [language, setLanguage] = useState(movie?.original_language || 'en');
  const [customPosterUrl, setCustomPosterUrl] = useState(movie?.custom_poster_url || '');
  const [customBackdropUrl, setCustomBackdropUrl] = useState(movie?.custom_backdrop_url || '');
  const [trailerUrl, setTrailerUrl] = useState(movie?.trailer_url || '');
  const [watchStatus, setWatchStatus] = useState(movie?.watch_status || 'unwatched');
  const [watchlistId, setWatchlistId] = useState<string>('none');
  const [saving, setSaving] = useState(false);

  // Fetch all available watchlists
  const { data: watchlistsData } = useQuery({
    queryKey: ['all-watchlists-flat', 'edit-modal'],
    queryFn: async () => {
      const res = await api.get('/watchlists?parentId=all&limit=1000');
      return res.data?.data;
    },
    enabled: open,
  });

  const flatWatchlists: any[] = useMemo(() => {
    return Array.isArray(watchlistsData)
      ? watchlistsData
      : watchlistsData?.watchlists || [];
  }, [watchlistsData]);

  const selectableWatchlists = useMemo(() => {
    return flatWatchlists.filter((w: any) => !w.is_system);
  }, [flatWatchlists]);

  // Synchronize state when movie changes or modal opens
  useEffect(() => {
    if (open && movie) {
      setTitle(movie.title || '');
      setOverview(movie.overview || '');
      setDirector(movie.director || '');
      setRuntime(movie.runtime || '');
      setLanguage(movie.original_language || 'en');
      setCustomPosterUrl(movie.custom_poster_url || '');
      setCustomBackdropUrl(movie.custom_backdrop_url || '');
      setTrailerUrl(movie.trailer_url || '');
      setWatchStatus(movie.watch_status || 'unwatched');

      const existingWlId =
        movie.watchlists && movie.watchlists.length > 0
          ? movie.watchlists[0].id
          : 'none';
      setWatchlistId(existingWlId);
    }
  }, [open, movie]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.patch(`/movies/${movie.user_movie_id}`, {
        custom_title: title.trim() || null,
        custom_overview: overview.trim() || null,
        custom_director: director.trim() || null,
        custom_runtime: runtime ? Number(runtime) : null,
        original_language: language.trim() || null,
        custom_poster_url: customPosterUrl.trim() || null,
        custom_backdrop_url: customBackdropUrl.trim() || null,
        trailer_url: trailerUrl.trim() || null,
        watch_status: watchStatus,
        watchlist_id: watchlistId === 'none' ? null : watchlistId,
      });

      queryClient.invalidateQueries({ queryKey: ['movie'] });
      queryClient.invalidateQueries({ queryKey: ['my-movies'] });
      queryClient.invalidateQueries({ queryKey: ['movies'] });
      queryClient.invalidateQueries({ queryKey: ['watchlist'] });
      queryClient.invalidateQueries({ queryKey: ['watchlists-root'] });
      queryClient.invalidateQueries({ queryKey: ['all-watchlists-flat'] });

      onUpdated();
      onClose();
    } catch {
      // Error handled by global client interceptor
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      scroll="paper"
      PaperProps={{
        sx: {
          backgroundColor: '#0F172A',
          backgroundImage: 'none',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: { xs: 2.5, sm: 3 },
          maxHeight: { xs: 'calc(100dvh - 32px)', sm: '88vh' },
          height: 'auto',
          display: 'flex',
          flexDirection: 'column',
          m: { xs: 1.5, sm: 3 },
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)',
        },
      }}
    >
      {/* Sticky Header with Title and Close Button */}
      <DialogTitle
        sx={{
          color: '#F8FAFC',
          p: { xs: 2, sm: 2.5 },
          pb: { xs: 1.5, sm: 2 },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          backgroundColor: '#0F172A',
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 36,
              height: 36,
              borderRadius: 2,
              backgroundColor: 'rgba(229, 169, 60, 0.12)',
              border: '1px solid rgba(229, 169, 60, 0.3)',
              color: '#E5A93C',
            }}
          >
            <EditNoteIcon sx={{ fontSize: 22 }} />
          </Box>
          <Box>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 700,
                fontSize: { xs: '1.05rem', sm: '1.2rem' },
                lineHeight: 1.2,
                color: '#F8FAFC',
              }}
            >
              Edit Movie Details & Overrides
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: '#94A3B8', fontSize: '0.75rem', display: { xs: 'none', sm: 'block' } }}
            >
              Customizations made here override standard TMDB metadata
            </Typography>
          </Box>
        </Box>

        <IconButton
          onClick={onClose}
          size="small"
          aria-label="Close dialog"
          sx={{
            color: '#94A3B8',
            p: 0.75,
            borderRadius: 1.5,
            border: '1px solid rgba(255, 255, 255, 0.08)',
            '&:hover': {
              color: '#F8FAFC',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderColor: 'rgba(255, 255, 255, 0.2)',
            },
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      {/* Vertically Scrollable Content Area */}
      <DialogContent
        dividers
        sx={{
          flex: '1 1 auto',
          overflowY: 'auto',
          p: { xs: 2, sm: 3 },
          borderColor: 'rgba(255, 255, 255, 0.08)',
          backgroundColor: '#0F172A',
          '&::-webkit-scrollbar': {
            width: 6,
          },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: 'rgba(255, 255, 255, 0.15)',
            borderRadius: 3,
          },
          '&::-webkit-scrollbar-thumb:hover': {
            backgroundColor: 'rgba(255, 255, 255, 0.25)',
          },
        }}
      >
        <Typography variant="body2" sx={{ color: '#94A3B8', mb: 2.5, fontSize: '0.85rem' }}>
          You own your metadata. Any modifications made here take precedence over TMDB data.
        </Typography>

        <Grid container spacing={{ xs: 2, sm: 2.5 }}>
          {/* Movie Title */}
          <Grid item xs={12} sm={8}>
            <TextField
              fullWidth
              size="small"
              label="Movie Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          {/* Watch Status */}
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              select
              size="small"
              label="Watch Status"
              value={watchStatus}
              onChange={(e) => setWatchStatus(e.target.value as any)}
              InputLabelProps={{ shrink: true }}
            >
              <MenuItem value="unwatched">Unwatched</MenuItem>
              <MenuItem value="watching">Watching</MenuItem>
              <MenuItem value="watched">Watched</MenuItem>
            </TextField>
          </Grid>

          {/* Watchlist Folder / Collection Option */}
          <Grid item xs={12} sm={6}>
            <Box>
              <Typography
                variant="caption"
                sx={{
                  color: '#94A3B8',
                  fontWeight: 600,
                  fontSize: '0.75rem',
                  mb: 0.5,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.6,
                }}
              >
                <FolderSpecialIcon sx={{ fontSize: 16, color: '#E5A93C' }} />
                Watchlist Folder / Collection
              </Typography>
              <WatchlistTreeSelect
                value={watchlistId}
                onChange={(id) => setWatchlistId(id)}
                watchlists={selectableWatchlists}
                label="Assign Watchlist"
                allowNone={true}
                noneLabel="None (Unassigned System Queue)"
                allowCreateNew={false}
                size="small"
                sx={{ width: '100%' }}
              />
            </Box>
          </Grid>

          {/* Original Language */}
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              select
              size="small"
              label="Original Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ mt: { xs: 0, sm: 2.2 } }}
            >
              {LANGUAGE_LIST.map((l) => (
                <MenuItem key={l.code} value={l.code}>
                  {l.name} ({l.code.toUpperCase()})
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          {/* Director */}
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              size="small"
              label="Director"
              value={director}
              onChange={(e) => setDirector(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          {/* Runtime */}
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Runtime (Minutes)"
              value={runtime}
              onChange={(e) => setRuntime(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          {/* Overview / Synopsis */}
          <Grid item xs={12}>
            <TextField
              fullWidth
              multiline
              rows={3}
              size="small"
              label="Overview / Synopsis"
              value={overview}
              onChange={(e) => setOverview(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          {/* Custom Poster Image URL */}
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              size="small"
              label="Custom Poster Image URL"
              placeholder="https://..."
              value={customPosterUrl}
              onChange={(e) => setCustomPosterUrl(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          {/* Custom Backdrop Banner URL */}
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              size="small"
              label="Custom Backdrop Banner URL"
              placeholder="https://..."
              value={customBackdropUrl}
              onChange={(e) => setCustomBackdropUrl(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          {/* Official Trailer URL */}
          <Grid item xs={12}>
            <TextField
              fullWidth
              size="small"
              label="Official Trailer URL (YouTube)"
              placeholder="https://www.youtube.com/watch?v=..."
              value={trailerUrl}
              onChange={(e) => setTrailerUrl(e.target.value)}
              helperText="Link or update the official YouTube trailer for this title"
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
        </Grid>
      </DialogContent>

      {/* Sticky Bottom Actions */}
      <DialogActions
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1.75,
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          backgroundColor: '#0B0F19',
          flexShrink: 0,
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 1.5,
        }}
      >
        <Button
          onClick={onClose}
          sx={{
            color: '#94A3B8',
            textTransform: 'none',
            fontWeight: 600,
            px: 2,
            '&:hover': { color: '#F8FAFC', backgroundColor: 'rgba(255, 255, 255, 0.05)' },
          }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={saving}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
          sx={{
            textTransform: 'none',
            fontWeight: 700,
            backgroundColor: '#E5A93C',
            color: '#0B0F19',
            px: 2.75,
            py: 0.8,
            borderRadius: 2,
            boxShadow: '0 4px 12px rgba(229, 169, 60, 0.25)',
            '&:hover': {
              backgroundColor: '#F59E0B',
              boxShadow: '0 6px 16px rgba(229, 169, 60, 0.35)',
            },
            '&.Mui-disabled': {
              backgroundColor: 'rgba(229, 169, 60, 0.3)',
              color: 'rgba(255, 255, 255, 0.4)',
            },
          }}
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
