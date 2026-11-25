import React, { useState, useEffect } from 'react';
import {
  Box,
  ToggleButtonGroup,
  ToggleButton,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  IconButton,
  Tooltip,
  Typography,
  Slider,
  Popover,
  Button,
  TextField,
  InputAdornment,
  Badge,
  Collapse,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import StarIcon from '@mui/icons-material/Star';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import FilterAltOffIcon from '@mui/icons-material/FilterAltOff';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { Tag, Genre } from '../../types/index.js';

const CURRENT_YEAR = new Date().getFullYear();
const MIN_YEAR = 1950;

export interface FilterBarProps {
  searchTerm?: string;
  onSearchChange?: (term: string) => void;
  status: string;
  onStatusChange: (status: string) => void;
  selectedMediaType?: 'all' | 'movie' | 'tv';
  onMediaTypeChange?: (mediaType: 'all' | 'movie' | 'tv') => void;
  selectedGenre?: string | number;
  onGenreChange: (genreId?: string | number) => void;
  selectedLanguage?: string;
  onLanguageChange: (language?: string) => void;
  selectedOtt?: string;
  onOttChange: (ott?: string) => void;
  selectedTag?: string;
  onTagChange: (tagId?: string) => void;
  ratingRange?: [number, number];
  onRatingRangeChange?: (range: [number, number]) => void;
  yearRange?: [number, number];
  onYearRangeChange?: (range: [number, number]) => void;
  isFavorite?: boolean;
  onFavoriteToggle: () => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
  availableTags: Tag[];
  availableGenres?: { predefined: Genre[]; custom: Genre[]; all: Genre[] } | Genre[];
  onReset: () => void;
}

const OTT_OPTIONS = [
  { value: 'Aha', label: 'Aha', color: '#FF5000' },
  { value: 'Apple TV+', label: 'Apple TV+', color: '#A3AAAE' },
  { value: 'Google Drive', label: 'Google Drive', color: '#34A853' },
  { value: 'JioCinema', label: 'JioCinema', color: '#D80075' },
  { value: 'JioHotstar', label: 'JioHotstar', color: '#113CCF' },
  { value: 'Netflix', label: 'Netflix', color: '#E50914' },
  { value: 'Amazon Prime Video', label: 'Prime Video', color: '#00A8E1' },
  { value: 'Sony LIV', label: 'Sony LIV', color: '#00E5FF' },
  { value: 'Sun NXT', label: 'Sun NXT', color: '#FF6B00' },
  { value: 'Vi Movies & TV', label: 'Vi Movies & TV', color: '#E40046' },
  { value: 'YouTube', label: 'YouTube', color: '#FF0000' },
  { value: 'Zee5', label: 'Zee5', color: '#8230C6' },
  { value: 'unassigned', label: 'Unassigned', color: '#94A3B8' },
];

const GENRE_OPTIONS = [
  { id: 28, name: 'Action' },
  { id: 12, name: 'Adventure' },
  { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' },
  { id: 80, name: 'Crime' },
  { id: 18, name: 'Drama' },
  { id: 10751, name: 'Family' },
  { id: 14, name: 'Fantasy' },
  { id: 36, name: 'History' },
  { id: 27, name: 'Horror' },
  { id: 9648, name: 'Mystery' },
  { id: 878, name: 'Science Fiction' },
  { id: 53, name: 'Thriller' },
  { id: 10752, name: 'War' },
];

const LANGUAGE_OPTIONS = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'Hindi' },
  { code: 'kn', name: 'Kannada' },
  { code: 'ko', name: 'Korean' },
  { code: 'ml', name: 'Malayalam' },
  { code: 'ta', name: 'Tamil' },
  { code: 'te', name: 'Telugu' },
];

export const FilterBar: React.FC<FilterBarProps> = ({
  searchTerm = '',
  onSearchChange,
  status,
  onStatusChange,
  selectedMediaType = 'all',
  onMediaTypeChange,
  selectedGenre,
  onGenreChange,
  selectedOtt,
  onOttChange,
  selectedLanguage,
  onLanguageChange,
  selectedTag,
  onTagChange,
  ratingRange = [1, 5],
  onRatingRangeChange,
  yearRange = [MIN_YEAR, CURRENT_YEAR],
  onYearRangeChange,
  isFavorite,
  onFavoriteToggle,
  sortBy,
  onSortChange,
  availableTags,
  availableGenres,
  onReset,
}) => {
  // Local state for debounced search
  const [searchInput, setSearchInput] = useState<string>(searchTerm);

  // Local state for popovers
  const [ratingAnchorEl, setRatingAnchorEl] = useState<null | HTMLElement>(null);
  const [localRatingRange, setLocalRatingRange] = useState<[number, number]>(ratingRange);

  const [yearAnchorEl, setYearAnchorEl] = useState<null | HTMLElement>(null);
  const [localYearRange, setLocalYearRange] = useState<[number, number]>(yearRange);

  // Mobile filters collapse toggle (open by default, can be toggled)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(true);

  // Sync search input from parent if updated externally
  useEffect(() => {
    setSearchInput(searchTerm);
  }, [searchTerm]);

  // Debounced search handler (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (onSearchChange && searchInput !== searchTerm) {
        onSearchChange(searchInput);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, onSearchChange, searchTerm]);

  // Sync rating range prop
  useEffect(() => {
    setLocalRatingRange(ratingRange);
  }, [ratingRange[0], ratingRange[1]]);

  // Sync year range prop
  useEffect(() => {
    setLocalYearRange(yearRange);
  }, [yearRange[0], yearRange[1]]);

  // Debounced notification for rating range
  useEffect(() => {
    if (localRatingRange[0] === ratingRange[0] && localRatingRange[1] === ratingRange[1]) {
      return;
    }
    const timer = setTimeout(() => {
      if (onRatingRangeChange) {
        onRatingRangeChange(localRatingRange);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [localRatingRange, onRatingRangeChange, ratingRange]);

  // Debounced notification for year range
  useEffect(() => {
    if (localYearRange[0] === yearRange[0] && localYearRange[1] === yearRange[1]) {
      return;
    }
    const timer = setTimeout(() => {
      if (onYearRangeChange) {
        onYearRangeChange(localYearRange);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [localYearRange, onYearRangeChange, yearRange]);

  const rawCustom: Genre[] = Array.isArray(availableGenres)
    ? availableGenres.filter(g => !g.is_predefined)
    : (availableGenres?.custom || []);

  const rawPredefined: Genre[] = Array.isArray(availableGenres)
    ? availableGenres.filter(g => g.is_predefined)
    : (availableGenres?.predefined?.length
        ? availableGenres.predefined
        : GENRE_OPTIONS.map(g => ({ id: g.id, tmdb_id: g.id, name: g.name, is_predefined: true })));

  const allGenresMap = new Map<string, Genre>();
  [...rawCustom, ...rawPredefined].forEach((g) => {
    const key = (g.name || '').trim().toLowerCase();
    if (key && !allGenresMap.has(key)) {
      allGenresMap.set(key, g);
    }
  });
  const allGenresList: Genre[] = Array.from(allGenresMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  const sortedTags: Tag[] = (availableTags || []).slice().sort((a, b) => a.name.localeCompare(b.name));

  // Count active non-default filters
  let activeFilterCount = 0;
  if (status !== 'all') activeFilterCount++;
  if (selectedMediaType !== 'all') activeFilterCount++;
  if (selectedGenre !== undefined && selectedGenre !== null && selectedGenre !== '') activeFilterCount++;
  if (selectedLanguage) activeFilterCount++;
  if (selectedOtt) activeFilterCount++;
  if (selectedTag) activeFilterCount++;
  if (localRatingRange[0] > 1 || localRatingRange[1] < 5) activeFilterCount++;
  if (localYearRange[0] > MIN_YEAR || localYearRange[1] < CURRENT_YEAR) activeFilterCount++;
  if (isFavorite) activeFilterCount++;
  if (searchInput.trim()) activeFilterCount++;

  const isYearActive = localYearRange[0] > MIN_YEAR || localYearRange[1] < CURRENT_YEAR;
  const isRatingActive = localRatingRange[0] > 1 || localRatingRange[1] < 5;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: { xs: 1.25, md: 1.75 },
        p: { xs: 1.5, sm: 2, md: 2.25 },
        backgroundColor: '#0B0F19',
        borderRadius: 3,
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.36)',
        backdropFilter: 'blur(12px)',
        mb: 3,
      }}
    >
      {/* ROW 1: Search, Toggles, and Quick Actions */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: { xs: 'nowrap', sm: 'wrap' },
          alignItems: 'center',
          gap: { xs: 1, sm: 1.5 },
          width: '100%',
        }}
      >
        {/* Search Input Field */}
        <TextField
          size="small"
          placeholder="Filter titles, directors, cast..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: '#E5A93C', fontSize: 18 }} />
              </InputAdornment>
            ),
            endAdornment: searchInput ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  onClick={() => {
                    setSearchInput('');
                    if (onSearchChange) onSearchChange('');
                  }}
                  sx={{ color: '#94A3B8', p: 0.2 }}
                >
                  <CloseIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </InputAdornment>
            ) : null,
          }}
          sx={{
            flex: { xs: '1 1 auto', sm: '1 1 220px', md: '1 1 260px' },
            minWidth: 0,
            maxWidth: { sm: 340, md: 380 },
            '& .MuiOutlinedInput-root': {
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
              borderRadius: 2,
              color: '#F8FAFC',
              fontSize: { xs: '0.82rem', sm: '0.875rem' },
              height: 38,
              '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.12)' },
              '&:hover fieldset': { borderColor: 'rgba(229, 169, 60, 0.5)' },
              '&.Mui-focused fieldset': { borderColor: '#E5A93C', borderWidth: 1 },
            },
          }}
        />

        {/* Desktop / Tablet Inline Toggles (Hidden on mobile xs, rendered in Row 2 on mobile) */}
        <Box
          sx={{
            display: { xs: 'none', sm: 'flex' },
            alignItems: 'center',
            gap: 1.2,
            flexWrap: 'wrap',
            ml: 'auto',
          }}
        >
          {/* Format Toggle */}
          {onMediaTypeChange && (
            <ToggleButtonGroup
              value={selectedMediaType}
              exclusive
              onChange={(_, val) => val && onMediaTypeChange(val)}
              size="small"
              sx={{
                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                borderRadius: 2,
                p: 0.3,
                height: 38,
                border: '1px solid rgba(255, 255, 255, 0.06)',
                '& .MuiToggleButton-root': {
                  color: '#94A3B8',
                  border: 'none',
                  px: { sm: 1.2, md: 1.6 },
                  py: 0.4,
                  fontWeight: 600,
                  fontSize: { sm: '0.74rem', md: '0.78rem' },
                  textTransform: 'none',
                  borderRadius: 1.5,
                  '&.Mui-selected': {
                    backgroundColor: 'rgba(168, 85, 247, 0.22)',
                    color: '#F8FAFC',
                    fontWeight: 700,
                    border: '1px solid rgba(168, 85, 247, 0.45)',
                    '&:hover': {
                      backgroundColor: 'rgba(168, 85, 247, 0.3)',
                    },
                  },
                },
              }}
            >
              <ToggleButton value="all">All Formats</ToggleButton>
              <ToggleButton value="movie">Movies</ToggleButton>
              <ToggleButton value="tv">Web Series</ToggleButton>
            </ToggleButtonGroup>
          )}

          {/* Status Toggle */}
          <ToggleButtonGroup
            value={status}
            exclusive
            onChange={(_, val) => val && onStatusChange(val)}
            size="small"
            sx={{
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              borderRadius: 2,
              p: 0.3,
              height: 38,
              border: '1px solid rgba(255, 255, 255, 0.06)',
              '& .MuiToggleButton-root': {
                color: '#94A3B8',
                border: 'none',
                px: { sm: 1.2, md: 1.6 },
                py: 0.4,
                fontWeight: 600,
                fontSize: { sm: '0.74rem', md: '0.78rem' },
                textTransform: 'none',
                borderRadius: 1.5,
                '&.Mui-selected': {
                  backgroundColor: '#E5A93C',
                  color: '#090D16',
                  fontWeight: 700,
                  '&:hover': {
                    backgroundColor: '#F5C869',
                  },
                },
              },
            }}
          >
            <ToggleButton value="all">All</ToggleButton>
            <ToggleButton value="unwatched">Unwatched</ToggleButton>
            <ToggleButton value="watching">Watching</ToggleButton>
            <ToggleButton value="watched">Watched</ToggleButton>
          </ToggleButtonGroup>

          {/* Favorite Toggle Button */}
          <Tooltip title={isFavorite ? 'Showing Favorites Only' : 'Filter Favorites'}>
            <IconButton
              onClick={onFavoriteToggle}
              sx={{
                width: 38,
                height: 38,
                backgroundColor: isFavorite ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                color: isFavorite ? '#EF4444' : '#64748B',
                border: isFavorite ? '1px solid rgba(239, 68, 68, 0.5)' : '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 2,
                flexShrink: 0,
                '&:hover': { color: '#EF4444', backgroundColor: 'rgba(239, 68, 68, 0.15)' },
              }}
            >
              {isFavorite ? <FavoriteIcon sx={{ fontSize: 19 }} /> : <FavoriteBorderIcon sx={{ fontSize: 19 }} />}
            </IconButton>
          </Tooltip>
        </Box>

        {/* Mobile Action Buttons on Row 1 (Favorite + Filter Expand + Reset) */}
        <Box sx={{ display: { xs: 'flex', sm: 'none' }, alignItems: 'center', gap: 0.8, flexShrink: 0 }}>
          {/* Favorite Button */}
          <IconButton
            onClick={onFavoriteToggle}
            sx={{
              width: 38,
              height: 38,
              backgroundColor: isFavorite ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.04)',
              color: isFavorite ? '#EF4444' : '#64748B',
              border: isFavorite ? '1px solid rgba(239, 68, 68, 0.5)' : '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: 2,
            }}
          >
            {isFavorite ? <FavoriteIcon sx={{ fontSize: 18 }} /> : <FavoriteBorderIcon sx={{ fontSize: 18 }} />}
          </IconButton>

          {/* Filter Collapse Toggle Button */}
          <Button
            size="small"
            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
            startIcon={
              <Badge badgeContent={activeFilterCount} color="warning">
                <FilterAltIcon sx={{ fontSize: 17 }} />
              </Badge>
            }
            endIcon={
              mobileFiltersOpen ? (
                <KeyboardArrowUpIcon sx={{ fontSize: 16 }} />
              ) : (
                <KeyboardArrowDownIcon sx={{ fontSize: 16 }} />
              )
            }
            sx={{
              height: 38,
              px: 1.2,
              backgroundColor: mobileFiltersOpen ? 'rgba(229, 169, 60, 0.15)' : 'rgba(255, 255, 255, 0.04)',
              border: mobileFiltersOpen ? '1px solid rgba(229, 169, 60, 0.4)' : '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: 2,
              color: mobileFiltersOpen ? '#E5A93C' : '#94A3B8',
              fontWeight: 600,
              fontSize: '0.78rem',
              textTransform: 'none',
              flexShrink: 0,
            }}
          >
            Filters
          </Button>

          {/* Reset Button on Mobile */}
          {activeFilterCount > 0 && (
            <IconButton
              onClick={() => {
                setSearchInput('');
                if (onSearchChange) onSearchChange('');
                setLocalYearRange([MIN_YEAR, CURRENT_YEAR]);
                setLocalRatingRange([1, 5]);
                onReset();
              }}
              sx={{
                width: 38,
                height: 38,
                backgroundColor: 'rgba(229, 169, 60, 0.12)',
                color: '#E5A93C',
                border: '1px solid rgba(229, 169, 60, 0.3)',
                borderRadius: 2,
              }}
            >
              <RestartAltIcon sx={{ fontSize: 18 }} />
            </IconButton>
          )}
        </Box>
      </Box>

      {/* ROW 2 (Mobile only): Clean Full-Width Segmented Controls */}
      <Box sx={{ display: { xs: 'flex', sm: 'none' }, flexDirection: 'column', gap: 1, width: '100%' }}>
        {/* Format Toggle for Mobile */}
        {onMediaTypeChange && (
          <ToggleButtonGroup
            value={selectedMediaType}
            exclusive
            fullWidth
            onChange={(_, val) => val && onMediaTypeChange(val)}
            size="small"
            sx={{
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              borderRadius: 2,
              p: 0.3,
              height: 34,
              width: '100%',
              border: '1px solid rgba(255, 255, 255, 0.06)',
              display: 'flex',
              '& .MuiToggleButton-root': {
                flex: 1,
                color: '#94A3B8',
                border: 'none',
                py: 0.4,
                px: 0.5,
                fontWeight: 600,
                fontSize: '0.74rem',
                textTransform: 'none',
                borderRadius: 1.5,
                whiteSpace: 'nowrap',
                '&.Mui-selected': {
                  backgroundColor: 'rgba(168, 85, 247, 0.22)',
                  color: '#F8FAFC',
                  fontWeight: 700,
                  border: '1px solid rgba(168, 85, 247, 0.45)',
                },
              },
            }}
          >
            <ToggleButton value="all">All Formats</ToggleButton>
            <ToggleButton value="movie">Movies</ToggleButton>
            <ToggleButton value="tv">Series</ToggleButton>
          </ToggleButtonGroup>
        )}

        {/* Status Toggle for Mobile */}
        <ToggleButtonGroup
          value={status}
          exclusive
          fullWidth
          onChange={(_, val) => val && onStatusChange(val)}
          size="small"
          sx={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            borderRadius: 2,
            p: 0.3,
            height: 34,
            width: '100%',
            border: '1px solid rgba(255, 255, 255, 0.06)',
            display: 'flex',
            '& .MuiToggleButton-root': {
              flex: 1,
              color: '#94A3B8',
              border: 'none',
              py: 0.4,
              px: 0.5,
              fontWeight: 600,
              fontSize: '0.72rem',
              textTransform: 'none',
              borderRadius: 1.5,
              whiteSpace: 'nowrap',
              '&.Mui-selected': {
                backgroundColor: '#E5A93C',
                color: '#090D16',
                fontWeight: 700,
                '&:hover': {
                  backgroundColor: '#F5C869',
                },
              },
            },
          }}
        >
          <ToggleButton value="all">All</ToggleButton>
          <ToggleButton value="unwatched">Unwatched</ToggleButton>
          <ToggleButton value="watching">Watching</ToggleButton>
          <ToggleButton value="watched">Watched</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Active Filter Chips Summary (Shows on all screens when non-default filters active) */}
      {activeFilterCount > 0 && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.8,
            flexWrap: 'wrap',
            py: 0.5,
            px: 0.2,
          }}
        >
          <Typography variant="caption" sx={{ color: '#E5A93C', fontWeight: 700, fontSize: '0.72rem', mr: 0.2 }}>
            Active ({activeFilterCount}):
          </Typography>
          {selectedGenre !== undefined && selectedGenre !== null && selectedGenre !== '' && (
            <Chip
              size="small"
              label={`Genre: ${allGenresList.find(g => String(g.tmdb_id || g.id || g.name) === String(selectedGenre))?.name || selectedGenre}`}
              onDelete={() => onGenreChange(undefined)}
              sx={{ height: 24, fontSize: '0.7rem', backgroundColor: 'rgba(229, 169, 60, 0.15)', color: '#E5A93C' }}
            />
          )}
          {selectedLanguage && (
            <Chip
              size="small"
              label={`Lang: ${LANGUAGE_OPTIONS.find(l => l.code === selectedLanguage)?.name || selectedLanguage}`}
              onDelete={() => onLanguageChange(undefined)}
              sx={{ height: 24, fontSize: '0.7rem', backgroundColor: 'rgba(229, 169, 60, 0.15)', color: '#E5A93C' }}
            />
          )}
          {selectedOtt && (
            <Chip
              size="small"
              label={`OTT: ${selectedOtt}`}
              onDelete={() => onOttChange(undefined)}
              sx={{ height: 24, fontSize: '0.7rem', backgroundColor: 'rgba(229, 169, 60, 0.15)', color: '#E5A93C' }}
            />
          )}
          {isYearActive && (
            <Chip
              size="small"
              label={`Year: ${localYearRange[0]}–${localYearRange[1]}`}
              onDelete={() => {
                const val: [number, number] = [MIN_YEAR, CURRENT_YEAR];
                setLocalYearRange(val);
                if (onYearRangeChange) onYearRangeChange(val);
              }}
              sx={{ height: 24, fontSize: '0.7rem', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38BDF8' }}
            />
          )}
          {isRatingActive && (
            <Chip
              size="small"
              label={`Rating: ${localRatingRange[0]}–${localRatingRange[1]} ★`}
              onDelete={() => {
                const val: [number, number] = [1, 5];
                setLocalRatingRange(val);
                if (onRatingRangeChange) onRatingRangeChange(val);
              }}
              sx={{ height: 24, fontSize: '0.7rem', backgroundColor: 'rgba(229, 169, 60, 0.15)', color: '#E5A93C' }}
            />
          )}
          {selectedTag && (
            <Chip
              size="small"
              label={`Tag: ${sortedTags.find(t => t.id === selectedTag)?.name || selectedTag}`}
              onDelete={() => onTagChange(undefined)}
              sx={{ height: 24, fontSize: '0.7rem', backgroundColor: 'rgba(229, 169, 60, 0.15)', color: '#E5A93C' }}
            />
          )}
          {isFavorite && (
            <Chip
              size="small"
              label="Favorites Only"
              onDelete={onFavoriteToggle}
              sx={{ height: 24, fontSize: '0.7rem', backgroundColor: 'rgba(239, 68, 68, 0.15)', color: '#EF4444' }}
            />
          )}
          <Button
            size="small"
            onClick={() => {
              setSearchInput('');
              if (onSearchChange) onSearchChange('');
              setLocalYearRange([MIN_YEAR, CURRENT_YEAR]);
              setLocalRatingRange([1, 5]);
              onReset();
            }}
            sx={{
              height: 24,
              fontSize: '0.7rem',
              color: '#94A3B8',
              p: 0,
              minWidth: 'auto',
              textTransform: 'none',
              textDecoration: 'underline',
              '&:hover': { color: '#E5A93C' },
            }}
          >
            Clear all
          </Button>
        </Box>
      )}

      {/* ROW 3: Detailed Filter Grid (Genre, Language, OTT, Year, Rating, Sort By, Reset) */}
      <Collapse in={mobileFiltersOpen} timeout="auto">
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, 1fr)',
              sm: 'repeat(3, 1fr)',
              md: 'repeat(4, 1fr)',
              lg: 'repeat(auto-fit, minmax(130px, 1fr))',
            },
            rowGap: { xs: 2.25, sm: 2 },
            columnGap: { xs: 1.25, sm: 1.5 },
            pt: { xs: 1.5, sm: 1 },
            pb: { xs: 0.5, sm: 0.5 },
            alignItems: 'center',
            width: '100%',
          }}
        >
          {/* Genre Dropdown */}
          <FormControl size="small" sx={{ width: '100%' }}>
            <InputLabel shrink sx={{ color: '#94A3B8', fontSize: '0.8rem', backgroundColor: '#0B0F19', px: 0.5, zIndex: 1 }}>
              Genre
            </InputLabel>
            <Select
              displayEmpty
              value={selectedGenre !== undefined && selectedGenre !== null ? String(selectedGenre) : ''}
              label="Genre"
              onChange={(e) => {
                const val = e.target.value;
                onGenreChange(val ? val : undefined);
              }}
              sx={{
                color: '#F8FAFC',
                fontSize: '0.82rem',
                height: 38,
                backgroundColor: 'rgba(255,255,255,0.03)',
                borderRadius: 2,
                '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.1)' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
              }}
            >
              <MenuItem value=""><em>All Genres</em></MenuItem>
              {allGenresList.map((g) => (
                <MenuItem key={g.id || g.name} value={String(g.tmdb_id || g.id || g.name)}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, width: '100%' }}>
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: g.color || '#E5A93C',
                        flexShrink: 0,
                      }}
                    />
                    <Typography noWrap variant="body2" sx={{ fontWeight: 600, color: '#F8FAFC', fontSize: '0.82rem' }}>
                      {g.name}
                    </Typography>
                    {g.movie_count !== undefined && (
                      <Typography variant="caption" sx={{ color: '#64748B', ml: 'auto' }}>
                        ({g.movie_count})
                      </Typography>
                    )}
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Language Dropdown */}
          <FormControl size="small" sx={{ width: '100%' }}>
            <InputLabel shrink sx={{ color: '#94A3B8', fontSize: '0.8rem', backgroundColor: '#0B0F19', px: 0.5, zIndex: 1 }}>
              Language
            </InputLabel>
            <Select
              displayEmpty
              value={selectedLanguage || ''}
              label="Language"
              onChange={(e) => onLanguageChange(e.target.value || undefined)}
              sx={{
                color: '#F8FAFC',
                fontSize: '0.82rem',
                height: 38,
                backgroundColor: 'rgba(255,255,255,0.03)',
                borderRadius: 2,
                '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.1)' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
              }}
            >
              <MenuItem value=""><em>All Languages</em></MenuItem>
              {LANGUAGE_OPTIONS.map((lang) => (
                <MenuItem key={lang.code} value={lang.code}>{lang.name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* OTT Platform Dropdown */}
          <FormControl size="small" sx={{ width: '100%' }}>
            <InputLabel shrink sx={{ color: '#94A3B8', fontSize: '0.8rem', backgroundColor: '#0B0F19', px: 0.5, zIndex: 1 }}>
              OTT Platform
            </InputLabel>
            <Select
              displayEmpty
              value={selectedOtt || ''}
              label="OTT Platform"
              onChange={(e) => onOttChange(e.target.value || undefined)}
              sx={{
                color: '#F8FAFC',
                fontSize: '0.82rem',
                height: 38,
                backgroundColor: 'rgba(255,255,255,0.03)',
                borderRadius: 2,
                '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.1)' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
              }}
            >
              <MenuItem value=""><em>All Streaming</em></MenuItem>
              {OTT_OPTIONS.map((ott) => (
                <MenuItem key={ott.value} value={ott.value}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: ott.color,
                        flexShrink: 0,
                      }}
                    />
                    <Typography noWrap variant="body2" sx={{ fontSize: '0.82rem' }}>
                      {ott.label}
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Year Range Button & Popover */}
          <Box sx={{ position: 'relative', width: '100%' }}>
            <Typography
              variant="caption"
              sx={{
                position: 'absolute',
                top: -8,
                left: 10,
                backgroundColor: '#0B0F19',
                px: 0.6,
                fontSize: '0.72rem',
                color: isYearActive ? '#38BDF8' : '#94A3B8',
                fontWeight: 600,
                zIndex: 2,
                lineHeight: 1,
              }}
            >
              Release Year
            </Typography>
            <Button
              size="small"
              fullWidth
              onClick={(e) => setYearAnchorEl(e.currentTarget)}
              sx={{
                height: 38,
                px: 1.5,
                color: isYearActive ? '#38BDF8' : '#F8FAFC',
                backgroundColor: isYearActive ? 'rgba(56, 189, 248, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                border: isYearActive ? '1px solid #38BDF8' : '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 2,
                textTransform: 'none',
                fontSize: '0.82rem',
                fontWeight: isYearActive ? 700 : 500,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                '&:hover': {
                  backgroundColor: isYearActive ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                  borderColor: isYearActive ? '#38BDF8' : 'rgba(255, 255, 255, 0.3)',
                },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
                <CalendarMonthIcon sx={{ fontSize: 16, mr: 0.8, color: isYearActive ? '#38BDF8' : '#94A3B8', flexShrink: 0 }} />
                <Typography noWrap sx={{ fontSize: '0.82rem', fontWeight: isYearActive ? 700 : 500 }}>
                  {isYearActive
                    ? (localYearRange[0] === localYearRange[1] ? `${localYearRange[0]}` : `${localYearRange[0]}–${localYearRange[1]}`)
                    : 'All Years'}
                </Typography>
              </Box>
              <KeyboardArrowDownIcon sx={{ fontSize: 18, color: '#94A3B8', flexShrink: 0 }} />
            </Button>
          </Box>

          <Popover
            open={Boolean(yearAnchorEl)}
            anchorEl={yearAnchorEl}
            onClose={() => setYearAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            transformOrigin={{ vertical: 'top', horizontal: 'center' }}
            PaperProps={{
              sx: {
                p: 2.5,
                width: 310,
                maxWidth: 'calc(100vw - 32px)',
                backgroundColor: '#0F172A',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: 2.5,
                boxShadow: '0 12px 36px rgba(0,0,0,0.6)',
              },
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
                Release Year Filter
              </Typography>
              <Chip
                label={localYearRange[0] === localYearRange[1] ? `${localYearRange[0]}` : `${localYearRange[0]} – ${localYearRange[1]}`}
                size="small"
                sx={{ backgroundColor: '#38BDF8', color: '#090D16', fontWeight: 800, fontSize: '0.72rem' }}
              />
            </Box>

            {/* Slider */}
            <Box sx={{ px: 1, py: 1 }}>
              <Slider
                value={localYearRange}
                onChange={(_, val) => setLocalYearRange(val as [number, number])}
                onChangeCommitted={(_, val) => {
                  const range = val as [number, number];
                  setLocalYearRange(range);
                  if (onYearRangeChange) onYearRangeChange(range);
                }}
                min={MIN_YEAR}
                max={CURRENT_YEAR}
                step={1}
                valueLabelDisplay="auto"
                marks={[
                  { value: 1950, label: '1950' },
                  { value: 1970, label: '1970' },
                  { value: 1990, label: '1990' },
                  { value: 2010, label: '2010' },
                  { value: CURRENT_YEAR, label: `${CURRENT_YEAR}` },
                ]}
                sx={{
                  color: '#38BDF8',
                  '& .MuiSlider-thumb': { backgroundColor: '#38BDF8' },
                  '& .MuiSlider-track': { backgroundColor: '#38BDF8' },
                  '& .MuiSlider-markLabel': { color: '#64748B', fontSize: '0.68rem' },
                }}
              />
            </Box>

            {/* Quick decade presets */}
            <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700, display: 'block', mt: 2, mb: 1 }}>
              QUICK DECADE PRESETS
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.8, flexWrap: 'wrap' }}>
              <Chip
                label="All (1950-Now)"
                size="small"
                onClick={() => {
                  const val: [number, number] = [MIN_YEAR, CURRENT_YEAR];
                  setLocalYearRange(val);
                  if (onYearRangeChange) onYearRangeChange(val);
                }}
                sx={{ cursor: 'pointer', backgroundColor: 'rgba(255,255,255,0.06)', color: '#94A3B8', fontSize: '0.7rem' }}
              />
              <Chip
                label="2020s"
                size="small"
                onClick={() => {
                  const val: [number, number] = [2020, CURRENT_YEAR];
                  setLocalYearRange(val);
                  if (onYearRangeChange) onYearRangeChange(val);
                }}
                sx={{ cursor: 'pointer', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38BDF8', fontSize: '0.7rem' }}
              />
              <Chip
                label="2010s"
                size="small"
                onClick={() => {
                  const val: [number, number] = [2010, 2019];
                  setLocalYearRange(val);
                  if (onYearRangeChange) onYearRangeChange(val);
                }}
                sx={{ cursor: 'pointer', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38BDF8', fontSize: '0.7rem' }}
              />
              <Chip
                label="2000s"
                size="small"
                onClick={() => {
                  const val: [number, number] = [2000, 2009];
                  setLocalYearRange(val);
                  if (onYearRangeChange) onYearRangeChange(val);
                }}
                sx={{ cursor: 'pointer', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38BDF8', fontSize: '0.7rem' }}
              />
              <Chip
                label="1990s"
                size="small"
                onClick={() => {
                  const val: [number, number] = [1990, 1999];
                  setLocalYearRange(val);
                  if (onYearRangeChange) onYearRangeChange(val);
                }}
                sx={{ cursor: 'pointer', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38BDF8', fontSize: '0.7rem' }}
              />
              <Chip
                label="Classic (1950-1989)"
                size="small"
                onClick={() => {
                  const val: [number, number] = [1950, 1989];
                  setLocalYearRange(val);
                  if (onYearRangeChange) onYearRangeChange(val);
                }}
                sx={{ cursor: 'pointer', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38BDF8', fontSize: '0.7rem' }}
              />
            </Box>
          </Popover>

          {/* Rating Range Button & Popover */}
          <Box sx={{ position: 'relative', width: '100%' }}>
            <Typography
              variant="caption"
              sx={{
                position: 'absolute',
                top: -8,
                left: 10,
                backgroundColor: '#0B0F19',
                px: 0.6,
                fontSize: '0.72rem',
                color: isRatingActive ? '#E5A93C' : '#94A3B8',
                fontWeight: 600,
                zIndex: 2,
                lineHeight: 1,
              }}
            >
              Star Rating
            </Typography>
            <Button
              size="small"
              fullWidth
              onClick={(e) => setRatingAnchorEl(e.currentTarget)}
              sx={{
                height: 38,
                px: 1.5,
                color: isRatingActive ? '#E5A93C' : '#F8FAFC',
                backgroundColor: isRatingActive ? 'rgba(229, 169, 60, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                border: isRatingActive ? '1px solid #E5A93C' : '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 2,
                textTransform: 'none',
                fontSize: '0.82rem',
                fontWeight: isRatingActive ? 700 : 500,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                '&:hover': {
                  backgroundColor: isRatingActive ? 'rgba(229, 169, 60, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                  borderColor: isRatingActive ? '#E5A93C' : 'rgba(255, 255, 255, 0.3)',
                },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
                <StarIcon sx={{ fontSize: 16, mr: 0.8, color: isRatingActive ? '#E5A93C' : '#94A3B8', flexShrink: 0 }} />
                <Typography noWrap sx={{ fontSize: '0.82rem', fontWeight: isRatingActive ? 700 : 500 }}>
                  {isRatingActive
                    ? `${localRatingRange[0].toFixed(1)}–${localRatingRange[1].toFixed(1)} ★`
                    : 'All Ratings'}
                </Typography>
              </Box>
              <KeyboardArrowDownIcon sx={{ fontSize: 18, color: '#94A3B8', flexShrink: 0 }} />
            </Button>
          </Box>

          <Popover
            open={Boolean(ratingAnchorEl)}
            anchorEl={ratingAnchorEl}
            onClose={() => setRatingAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            transformOrigin={{ vertical: 'top', horizontal: 'center' }}
            PaperProps={{
              sx: {
                p: 2.5,
                width: 300,
                maxWidth: 'calc(100vw - 32px)',
                backgroundColor: '#0F172A',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: 2.5,
                boxShadow: '0 12px 36px rgba(0,0,0,0.6)',
              },
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
                Star Rating Filter
              </Typography>
              <Chip
                label={`${localRatingRange[0].toFixed(1)} – ${localRatingRange[1].toFixed(1)} ★`}
                size="small"
                sx={{ backgroundColor: '#E5A93C', color: '#090D16', fontWeight: 800, fontSize: '0.72rem' }}
              />
            </Box>

            {/* Slider */}
            <Box sx={{ px: 1, py: 1 }}>
              <Slider
                value={localRatingRange}
                onChange={(_, val) => setLocalRatingRange(val as [number, number])}
                onChangeCommitted={(_, val) => {
                  const range = val as [number, number];
                  setLocalRatingRange(range);
                  if (onRatingRangeChange) onRatingRangeChange(range);
                }}
                min={1}
                max={5}
                step={0.5}
                marks={[
                  { value: 1, label: '1 ★' },
                  { value: 2, label: '2 ★' },
                  { value: 3, label: '3 ★' },
                  { value: 4, label: '4 ★' },
                  { value: 5, label: '5 ★' },
                ]}
                sx={{
                  color: '#E5A93C',
                  '& .MuiSlider-thumb': { backgroundColor: '#E5A93C' },
                  '& .MuiSlider-track': { backgroundColor: '#E5A93C' },
                  '& .MuiSlider-markLabel': { color: '#64748B', fontSize: '0.7rem' },
                }}
              />
            </Box>

            {/* Presets */}
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2.5 }}>
              <Chip
                label="All (1-5)"
                size="small"
                onClick={() => {
                  const val: [number, number] = [1, 5];
                  setLocalRatingRange(val);
                  if (onRatingRangeChange) onRatingRangeChange(val);
                }}
                sx={{ cursor: 'pointer', backgroundColor: 'rgba(255,255,255,0.06)', color: '#94A3B8' }}
              />
              <Chip
                label="4.0+ Stars"
                size="small"
                onClick={() => {
                  const val: [number, number] = [4.0, 5.0];
                  setLocalRatingRange(val);
                  if (onRatingRangeChange) onRatingRangeChange(val);
                }}
                sx={{ cursor: 'pointer', backgroundColor: 'rgba(229, 169, 60, 0.15)', color: '#E5A93C' }}
              />
              <Chip
                label="3.0+ Stars"
                size="small"
                onClick={() => {
                  const val: [number, number] = [3.0, 5.0];
                  setLocalRatingRange(val);
                  if (onRatingRangeChange) onRatingRangeChange(val);
                }}
                sx={{ cursor: 'pointer', backgroundColor: 'rgba(229, 169, 60, 0.15)', color: '#E5A93C' }}
              />
            </Box>
          </Popover>

          {/* Tag Dropdown */}
          {availableTags.length > 0 && (
            <FormControl size="small" sx={{ width: '100%' }}>
              <InputLabel shrink sx={{ color: '#94A3B8', fontSize: '0.8rem', backgroundColor: '#0B0F19', px: 0.5, zIndex: 1 }}>
                Tag
              </InputLabel>
              <Select
                displayEmpty
                value={selectedTag || ''}
                label="Tag"
                onChange={(e) => onTagChange(e.target.value || undefined)}
                sx={{
                  color: '#F8FAFC',
                  fontSize: '0.82rem',
                  height: 38,
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  borderRadius: 2,
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.1)' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
                }}
              >
                <MenuItem value=""><em>All Tags</em></MenuItem>
                {sortedTags.map((t) => (
                  <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          {/* Sort Selector */}
          <FormControl size="small" sx={{ width: '100%' }}>
            <InputLabel shrink sx={{ color: '#94A3B8', fontSize: '0.8rem', backgroundColor: '#0B0F19', px: 0.5, zIndex: 1 }}>
              Sort By
            </InputLabel>
            <Select
              displayEmpty
              value={sortBy}
              label="Sort By"
              onChange={(e) => onSortChange(e.target.value)}
              sx={{
                color: '#F8FAFC',
                fontSize: '0.82rem',
                height: 38,
                backgroundColor: 'rgba(255,255,255,0.03)',
                borderRadius: 2,
                '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.1)' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#E5A93C' },
              }}
            >
              <MenuItem value="added_at">Recently Added</MenuItem>
              <MenuItem value="my_rating">Highest My Rated</MenuItem>
              <MenuItem value="tmdb_rating">Highest TMDB Rated</MenuItem>
              <MenuItem value="release_date">Release Date</MenuItem>
              <MenuItem value="title">Movie Title</MenuItem>
              <MenuItem value="runtime">Runtime</MenuItem>
            </Select>
          </FormControl>

          {/* Reset Button (Mobile span 2 cols, Desktop single col) */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gridColumn: { xs: 'span 2', sm: 'auto' },
            }}
          >
            <Tooltip title={activeFilterCount > 0 ? `Reset ${activeFilterCount} active filters` : 'Reset filters'}>
              <Button
                size="small"
                fullWidth
                onClick={() => {
                  setSearchInput('');
                  if (onSearchChange) onSearchChange('');
                  setLocalYearRange([MIN_YEAR, CURRENT_YEAR]);
                  setLocalRatingRange([1, 5]);
                  onReset();
                }}
                disabled={activeFilterCount === 0}
                startIcon={
                  <Badge badgeContent={activeFilterCount} color="warning" overlap="circular">
                    <RestartAltIcon sx={{ fontSize: 18 }} />
                  </Badge>
                }
                sx={{
                  height: 38,
                  color: activeFilterCount > 0 ? '#E5A93C' : '#64748B',
                  backgroundColor: activeFilterCount > 0 ? 'rgba(229, 169, 60, 0.1)' : 'rgba(255, 255, 255, 0.03)',
                  border: activeFilterCount > 0 ? '1px solid rgba(229, 169, 60, 0.3)' : '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: 2,
                  textTransform: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  '&:hover': { color: '#E5A93C', backgroundColor: 'rgba(229, 169, 60, 0.2)' },
                  '&.Mui-disabled': { color: '#475569', borderColor: 'rgba(255, 255, 255, 0.04)' },
                }}
              >
                Reset All Filters
              </Button>
            </Tooltip>
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
};
