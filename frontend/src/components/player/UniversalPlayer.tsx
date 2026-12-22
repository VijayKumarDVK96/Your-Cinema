import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';

interface ParsedSubtitleCue {
  start: number;
  end: number;
  text: string;
}

function parseWebVTT(vttText: string): ParsedSubtitleCue[] {
  const cues: ParsedSubtitleCue[] = [];
  const blocks = vttText.split(/\r?\n\r?\n/);
  const timeRegex = /(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})/;

  for (const block of blocks) {
    const lines = block.trim().split(/\r?\n/);
    let timeLineIdx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (timeRegex.test(lines[i])) {
        timeLineIdx = i;
        break;
      }
    }
    if (timeLineIdx !== -1) {
      const match = lines[timeLineIdx].match(timeRegex);
      if (match) {
        const parseSec = (h: string | undefined, m: string, s: string, ms: string) =>
          (parseInt(h || '0', 10) * 3600) + (parseInt(m, 10) * 60) + parseInt(s, 10) + (parseInt(ms, 10) / 1000);
        const start = parseSec(match[1], match[2], match[3], match[4]);
        const end = parseSec(match[5], match[6], match[7], match[8]);
        const text = lines.slice(timeLineIdx + 1).join('\n').replace(/<[^>]+>/g, '').trim();
        if (text) {
          cues.push({ start, end, text });
        }
      }
    }
  }
  return cues;
}

import {
  Dialog,
  DialogContent,
  IconButton,
  Box,
  Typography,
  Button,
  Chip,
  Stack,
  Tooltip,
  TextField,
  ButtonGroup,
  Menu,
  MenuItem,
  useMediaQuery,
  useTheme,
  Switch,
  FormControlLabel,
  Divider,
  CircularProgress,
  Slider,
  Paper,
  Fade,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import MovieIcon from '@mui/icons-material/Movie';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CheckIcon from '@mui/icons-material/Check';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import Brightness6Icon from '@mui/icons-material/Brightness6';
import GraphicEqIcon from '@mui/icons-material/GraphicEq';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import ClosedCaptionIcon from '@mui/icons-material/ClosedCaption';
import ClosedCaptionDisabledIcon from '@mui/icons-material/ClosedCaptionDisabled';
import Replay10Icon from '@mui/icons-material/Replay10';
import Forward10Icon from '@mui/icons-material/Forward10';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import StayCurrentPortraitIcon from '@mui/icons-material/StayCurrentPortrait';
import SettingsIcon from '@mui/icons-material/Settings';
import AudiotrackIcon from '@mui/icons-material/Audiotrack';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import SpeedIcon from '@mui/icons-material/Speed';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import PictureInPictureAltIcon from '@mui/icons-material/PictureInPictureAlt';
import PaletteIcon from '@mui/icons-material/Palette';
import TvIcon from '@mui/icons-material/Tv';

import '@vidstack/react/player/styles/default/theme.css';
import '@vidstack/react/player/styles/default/captions.css';
import {
  MediaPlayer,
  MediaProvider,
  type MediaPlayerInstance,
} from '@vidstack/react';

import { useQueryClient } from '@tanstack/react-query';
import { usePlayer } from '../../context/PlayerContext.js';
import { api } from '../../api/client.js';
import { getOttMeta, OttBadge } from '../../utils/ottProviders.js';
import { extractDriveFileId, getDrivePreviewUrl, getDriveViewUrl, isDriveSource } from '../../utils/googleDrive.js';
import { extractYouTubeId, getYouTubeEmbedUrl, isYouTubeSource } from '../../utils/youtube.js';

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: any;
  }
}

interface AudioTrackInfo {
  id: string;
  index: number;
  globalIndex?: number;
  label: string;
  language: string;
  codec?: string;
  selected: boolean;
}

interface SubtitleTrackInfo {
  id: string;
  index: number;
  label: string;
  language: string;
  src: string;
  default: boolean;
}

type PlayerThemeMode = 'jellyfin' | 'plex';

// Format time in 00:00:00 or 00:00
const formatPlaybackTime = (totalSeconds: number = 0): string => {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const parsePlaybackInput = (input: string): number | null => {
  if (!input) return null;
  const clean = input.trim();
  const parts = clean.split(':').map((p) => parseInt(p, 10));
  if (parts.some((p) => isNaN(p))) {
    let total = 0;
    const hMatch = clean.match(/(\d+)\s*h/i);
    const mMatch = clean.match(/(\d+)\s*m/i);
    const sMatch = clean.match(/(\d+)\s*s/i);
    if (hMatch || mMatch || sMatch) {
      if (hMatch) total += parseInt(hMatch[1], 10) * 3600;
      if (mMatch) total += parseInt(mMatch[1], 10) * 60;
      if (sMatch) total += parseInt(sMatch[1], 10);
      return total;
    }
    const num = Number(clean);
    return isNaN(num) ? null : num * 60;
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 1) {
    return parts[0] * 60;
  }
  return null;
};

export const UniversalPlayer: React.FC = () => {
  const theme = useTheme();
  const isMobileOrTablet = useMediaQuery(theme.breakpoints.down('md'));
  const { isOpen, activeMovie, activeSource, closePlayer, openPlayer } = usePlayer();
  const queryClient = useQueryClient();

  const runtimeSec = Math.max((activeMovie?.runtime || 120) * 60, 600);
  const rawInitialSec = activeMovie?.playback_position_sec || 0;
  // Never resume at (or within the last 30s of) the credits after a completed watch.
  const initialSec = rawInitialSec > 0 && rawInitialSec < runtimeSec - 30 ? rawInitialSec : 0;
  const currentSecRef = useRef<number>(initialSec);
  const initialSeekDoneRef = useRef<boolean>(false);
  const seekRetryTimerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const nativeVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaSrcRef = useRef<{ src: string; type: 'video/mp4' }>({ src: '', type: 'video/mp4' });
  const shouldResumePlaybackRef = useRef<boolean>(true);
  const isSwitchingSourceRef = useRef<boolean>(false);
  const dragSeekSecRef = useRef<number | null>(null);

  const [playerKey, setPlayerKey] = useState<number>(0);
  // Absolute movie position at which the current stream was started.
  // For transcoded streams the backend restarts FFmpeg at this timestamp.
  const [streamStartSec, setStreamStartSec] = useState<number>(initialSec);
  const [progressReady, setProgressReady] = useState<boolean>(false);
  // Short-lived, file-scoped token for OAuth-protected Drive files.
  const [driveStreamToken, setDriveStreamToken] = useState<string | null>(null);
  const [driveAuthReady, setDriveAuthReady] = useState<boolean>(false);
  // Container type/metadata must be known *before* the media element mounts:
  // otherwise an MKV briefly mounts as a direct MP4 stream, which cannot seek
  // and corrupts the resume position.
  const [driveInfoReady, setDriveInfoReady] = useState<boolean>(true);
  const [driveFileIsMkv, setDriveFileIsMkv] = useState<boolean>(false);

  // The video stage is sized to the stream's real aspect ratio so the control
  // bar and subtitles hug the picture instead of floating in letterbox space.
  const [stageHost, setStageHost] = useState<HTMLDivElement | null>(null);
  const [videoAspect, setVideoAspect] = useState<number>(16 / 9);
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);

  // Every open (even of the same movie) gets a fresh session id. Readiness
  // flags from the previous session are therefore never reused to mount the
  // media element early, which used to send one stream request to the wrong
  // resume position and then immediately remount at the right one.
  const sessionIdRef = useRef<number>(0);
  const sessionKeyRef = useRef<string>('');
  const [readySessionId, setReadySessionId] = useState<number>(-1);
  const sessionKey = `${isOpen ? 'o' : 'c'}:${activeMovie?.user_movie_id || ''}:${activeSource?.id || ''}`;
  if (sessionKeyRef.current !== sessionKey) {
    sessionKeyRef.current = sessionKey;
    sessionIdRef.current += 1;
  }

  const withDriveStreamToken = useCallback((url: string): string => {
    if (!driveStreamToken) return url;
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}st=${encodeURIComponent(driveStreamToken)}`;
  }, [driveStreamToken]);
  const [isEditingTime, setIsEditingTime] = useState<boolean>(false);
  const [timeInputValue, setTimeInputValue] = useState<string>('');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isAudioSwitching, setIsAudioSwitching] = useState<boolean>(false);
  const [isTranscodedStream, setIsTranscodedStream] = useState<boolean>(false);

  // Player Theme mode: locked to cyan/purple default
  const [playerThemeMode] = useState<PlayerThemeMode>('jellyfin');

  // OSD overlay stats for nerds / shortcuts
  const [showStatsForNerds, setShowStatsForNerds] = useState<boolean>(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState<boolean>(false);

  // Audio track management & sync delay
  const [audioTracks, setAudioTracks] = useState<AudioTrackInfo[]>([]);
  const [selectedAudioIndex, setSelectedAudioIndex] = useState<number>(0);
  const [audioDelaySec, setAudioDelaySec] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('yourcinema_audio_delay');
      return saved ? parseFloat(saved) : 0;
    } catch {
      return 0;
    }
  });
  const [audioMenuAnchor, setAudioMenuAnchor] = useState<null | HTMLElement>(null);

  // Subtitle track management & Default Subtitles toggle
  const [embeddedSubtitles, setEmbeddedSubtitles] = useState<SubtitleTrackInfo[]>([]);
  const [selectedSubtitleId, setSelectedSubtitleId] = useState<string>('default');
  const [subtitleDelaySec, setSubtitleDelaySec] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('yourcinema_subtitle_delay');
      return saved ? parseFloat(saved) : 0;
    } catch {
      return 0;
    }
  });
  const [subtitleMenuAnchor, setSubtitleMenuAnchor] = useState<null | HTMLElement>(null);
  const [defaultSubtitlesEnabled, setDefaultSubtitlesEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('yourcinema_default_subtitles_enabled');
      // Subtitles are enabled by default for all videos unless explicitly turned off
      return saved === null ? true : saved !== 'false';
    } catch {
      return true;
    }
  });

  // Mobile / Tablet vertical view mode: 'contain' | 'vertical-fit' | 'fill'
  const [viewMode, setViewMode] = useState<'contain' | 'vertical-fit' | 'fill'>('contain');

  // Stream quality state: 'auto' | '1080p' | '720p' | '480p' | '360p' | 'direct'
  const [streamQuality, setStreamQuality] = useState<'auto' | '1080p' | '720p' | '480p' | '360p' | 'direct'>(() => {
    try {
      const saved = localStorage.getItem('yourcinema_stream_quality');
      return (saved as any) || 'auto';
    } catch {
      return 'auto';
    }
  });
  const [qualityMenuAnchor, setQualityMenuAnchor] = useState<null | HTMLElement>(null);

  // Playback speed selector anchor
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [speedMenuAnchor, setSpeedMenuAnchor] = useState<null | HTMLElement>(null);
  const [themeMenuAnchor, setThemeMenuAnchor] = useState<null | HTMLElement>(null);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Sound Mute & Volume state
  const [volume, setVolume] = useState<number>(100);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Ripple feedback for double tap seek
  const [seekFeedback, setSeekFeedback] = useState<{ type: 'rewind' | 'forward'; id: number } | null>(null);

  // Mobile brightness & gesture feedback state
  const [brightness, setBrightness] = useState<number>(100);
  const [gestureFeedback, setGestureFeedback] = useState<{ type: 'brightness' | 'volume'; value: number } | null>(null);
  const [playPauseFeedback, setPlayPauseFeedback] = useState<'play' | 'pause' | null>(null);
  const gestureTimeoutRef = useRef<any>(null);
  const playPauseTimeoutRef = useRef<any>(null);
  const tapTimeoutRef = useRef<any>(null);
  const lastTapRef = useRef<{ time: number; zone: 'left' | 'center' | 'right' } | null>(null);
  const lastTouchEndRef = useRef<number>(0);
  const touchGestureRef = useRef<{
    startX: number;
    startY: number;
    zone: 'left' | 'center' | 'right';
    mode: 'pending' | 'brightness' | 'volume' | 'ignore';
    moved: boolean;
    initialValue: number;
    containerHeight: number;
  } | null>(null);

  // Weak connection and buffer stall detection
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [showWeakNetworkHint, setShowWeakNetworkHint] = useState<boolean>(false);
  const bufferTimerRef = useRef<any>(null);
  const streamRecoveryAttemptsRef = useRef<number>(0);

  // YouTube-style Buffer Chunk Strategy: 50MB (Normal) vs 10MB (Low Connection)
  const [bufferChunkMode, setBufferChunkMode] = useState<'50mb' | '10mb'>(() => {
    try {
      const saved = localStorage.getItem('yourcinema_buffer_chunk');
      if (saved === '10mb' || saved === '50mb') return saved;
      const navConn = (navigator as any).connection;
      if (navConn && (navConn.effectiveType === '2g' || navConn.effectiveType === '3g' || navConn.downlink < 3)) {
        return '10mb';
      }
      return '50mb';
    } catch {
      return '50mb';
    }
  });
  const [bufferMenuAnchor, setBufferMenuAnchor] = useState<null | HTMLElement>(null);

  // Responsive desktop player controls & scrubber state
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentPlaybackSec, setCurrentPlaybackSec] = useState<number>(initialSec);
  const [bufferedSec, setBufferedSec] = useState<number>(0);
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [hoverTimeSec, setHoverTimeSec] = useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = useState<number>(0);
  const [isHoveringTimeline, setIsHoveringTimeline] = useState<boolean>(false);
  const [isDraggingTimeline, setIsDraggingTimeline] = useState<boolean>(false);
  const controlsTimeoutRef = useRef<any>(null);
  const scrubberContainerRef = useRef<HTMLDivElement>(null);

  const vidstackPlayerRef = useRef<MediaPlayerInstance>(null);
  const ytPlayerRef = useRef<any>(null);

  // Reset seek and track states when a new movie/session opens
  useEffect(() => {
    if (isOpen) {
      initialSeekDoneRef.current = false;
      shouldResumePlaybackRef.current = true;
      isSwitchingSourceRef.current = false;
      currentSecRef.current = initialSec;
      setCurrentPlaybackSec(initialSec);
      setStreamStartSec(initialSec);
      setProgressReady(false);
      setDriveStreamToken(null);
      setDriveAuthReady(false);
      setDriveInfoReady(!isDriveSource(activeSource));
      setDriveFileIsMkv(false);
      setStageSize(null);
      setVideoAspect(16 / 9);
      setBufferedSec(0);
      setIsPlaying(true);
      setControlsVisible(true);
      setStreamError(null);
      setIsAudioSwitching(false);
      setIsBuffering(false);
      setShowWeakNetworkHint(false);
      streamRecoveryAttemptsRef.current = 0;
      setAudioTracks([]);
      setSelectedAudioIndex(0);
      setIsTranscodedStream(false);
      setEmbeddedSubtitles([]);
      setSelectedSubtitleId(defaultSubtitlesEnabled ? 'default' : 'off');
      setShowStatsForNerds(false);
      setShowShortcutsHelp(false);
    }
    return () => {
      if (seekRetryTimerRef.current) {
        clearTimeout(seekRetryTimerRef.current);
        seekRetryTimerRef.current = null;
      }
      if (bufferTimerRef.current) {
        clearTimeout(bufferTimerRef.current);
        bufferTimerRef.current = null;
      }
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
        controlsTimeoutRef.current = null;
      }
    };
  }, [isOpen, activeMovie?.user_movie_id, initialSec, defaultSubtitlesEnabled]);

  // Fetch the authoritative resume position before mounting the media element.
  // Rendering the player only after this resolves prevents a flash of playback
  // from 0:00 and prevents the old "resume at the credits" bug.
  useEffect(() => {
    if (!isOpen || !activeMovie?.user_movie_id) {
      setProgressReady(true);
      return;
    }

    let isSubscribed = true;
    setProgressReady(false);

    api.get(`/sources/movie/${activeMovie.user_movie_id}/progress`)
      .then((res) => {
        if (!isSubscribed) return;
        const progress = res.data?.data;
        const savedPos = typeof progress?.last_played_position_sec === 'number'
          ? progress.last_played_position_sec
          : 0;
        const completed = progress?.completed === true || (savedPos > 0 && savedPos >= runtimeSec - 30);
        const resume = !completed && savedPos > 0 && savedPos < runtimeSec - 30 ? savedPos : 0;

        currentSecRef.current = resume;
        initialSeekDoneRef.current = resume === 0;
        setCurrentPlaybackSec(resume);
        setStreamStartSec(resume);
      })
      .catch(() => {
        // Keep the position already attached to the movie payload.
      })
      .finally(() => {
        if (isSubscribed) setProgressReady(true);
      });

    return () => {
      isSubscribed = false;
    };
  }, [isOpen, activeMovie?.user_movie_id, runtimeSec]);

  const isDrive = isDriveSource(activeSource);
  const isYouTube =
    activeSource?.source_type === 'youtube' ||
    isYouTubeSource(activeSource) ||
    (!activeSource && Boolean(activeMovie?.trailer_url));
  const isOtt = !isDrive && !isYouTube && (activeSource?.source_type === 'ott' || Boolean(activeSource?.provider_name));
  const ottMeta = isOtt && activeSource ? getOttMeta(activeSource.provider_name, activeSource.provider_icon) : null;

  // Auto-launch OTT sources directly in a new tab and close player dialog
  useEffect(() => {
    if (isOpen && isOtt && activeSource && activeMovie) {
      const meta = getOttMeta(activeSource.provider_name, activeSource.provider_icon);
      const raw = activeSource.external_url || '';
      const targetUrl = (raw && !raw.includes('themoviedb.org')) ? raw : meta.getDefaultSearchUrl(activeMovie.title);
      if (targetUrl) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
        closePlayer();
      }
    }
  }, [isOpen, isOtt, activeSource, activeMovie, closePlayer]);

  // Google Drive URLs
  const driveFileId = isDrive
    ? extractDriveFileId(activeSource?.external_file_id || activeSource?.external_url)
    : '';
  const drivePreviewUrl = driveFileId ? getDrivePreviewUrl(driveFileId) : null;

  // Fetch a file-scoped token so OAuth-protected files can be streamed by the
  // media element without putting the app JWT in the video URL.
  useEffect(() => {
    if (!isOpen || !isDrive || !driveFileId) {
      setDriveStreamToken(null);
      setDriveAuthReady(true);
      return;
    }

    let cancelled = false;
    setDriveAuthReady(false);

    api.get(`/sources/drive/${driveFileId}/stream-token`)
      .then((res) => {
        if (cancelled) return;
        setDriveStreamToken(res.data?.data?.token || null);
      })
      .catch(() => {
        if (!cancelled) setDriveStreamToken(null);
      })
      .finally(() => {
        if (!cancelled) setDriveAuthReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isDrive, driveFileId]);

  // Resolve the container type before mounting the media element. The stream
  // endpoint always remuxes non-MP4 files, but the client must know that too:
  // a "direct" (seekable) assumption on a growing remux stream jumps to 0:00
  // on every seek and skips the resume timestamp entirely.
  useEffect(() => {
    if (!isOpen || !isDrive || !driveFileId) {
      setDriveInfoReady(true);
      return;
    }
    if (!driveAuthReady) return;

    let cancelled = false;
    setDriveInfoReady(false);

    api.get(withDriveStreamToken(`/sources/drive/${driveFileId}/info`))
      .then((res) => {
        if (cancelled) return;
        const data = res.data?.data;
        if (data?.isMkv) {
          setDriveFileIsMkv(true);
          setIsTranscodedStream(true);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setDriveInfoReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isDrive, driveFileId, driveAuthReady, withDriveStreamToken]);

  // Mark this session ready only once every prerequisite for *this* open has
  // resolved. The computed value below is then used to gate the media element.
  useEffect(() => {
    if (!isOpen) return;
    if (!progressReady || !driveAuthReady || !driveInfoReady) return;
    if (readySessionId !== sessionIdRef.current) {
      setReadySessionId(sessionIdRef.current);
    }
  }, [isOpen, progressReady, driveAuthReady, driveInfoReady, readySessionId]);

  const sessionReady = isOpen && readySessionId === sessionIdRef.current;

  // Decide synchronously (before the first stream request) whether this file
  // needs the FFmpeg transcode/remux pipeline. Doing this after mount caused a
  // broken raw-MKV first load that could not be seeked.
  const sourceFileName = (activeSource?.file_name || activeSource?.external_url || '').toLowerCase();
  const isMkvSource = sourceFileName.includes('.mkv') || sourceFileName.includes('matroska') || driveFileIsMkv;
  // Browsers can play some MKVs but cannot seek them reliably, so MKV always
  // goes through the remux/transcode pipeline even when Direct is selected.
  const forceDirect = streamQuality === 'direct' && !isMkvSource;
  const requiresTranscode = Boolean(
    isDrive &&
    driveFileId &&
    !forceDirect &&
    (isMkvSource ||
      isTranscodedStream ||
      selectedAudioIndex > 0 ||
      streamQuality !== 'auto')
  );
  const directQualityLabel = isMkvSource ? 'Direct Remux' : 'Direct Pass-Through';

  // Fetch embedded audio tracks and subtitles from backend ffprobe
  useEffect(() => {
    if (!isOpen || !isDrive || !driveFileId || !driveAuthReady) return;
    let isSubscribed = true;

    const fn = (activeSource?.file_name || activeSource?.provider_name || '').toLowerCase();
    if (fn.endsWith('.mkv') || fn.includes('.mkv')) {
      setIsTranscodedStream(true);
    }

    api.get(withDriveStreamToken(`/sources/drive/${driveFileId}/media-info`))
      .then((res) => {
        if (!isSubscribed) return;
        const data = res.data?.data;
        if (data?.isTranscoded || data?.isMkv) {
          setIsTranscodedStream(true);
        }
        if (data?.video?.width > 0 && data?.video?.height > 0) {
          const next = data.video.width / data.video.height;
          setVideoAspect((prev) => (Math.abs(prev - next) < 0.001 ? prev : next));
        }
        if (data?.audioTracks && data.audioTracks.length > 0) {
          setAudioTracks(data.audioTracks);
          try {
            const pref = localStorage.getItem('yourcinema_preferred_audio_lang');
            if (pref) {
              const matched = data.audioTracks.find((t: any) => t.language?.toLowerCase() === pref.toLowerCase() || t.label?.toLowerCase().includes(pref.toLowerCase()));
              if (matched) setSelectedAudioIndex(matched.index || 0);
            }
          } catch {}
        }
        if (data?.subtitleTracks && data.subtitleTracks.length > 0) {
          setEmbeddedSubtitles(data.subtitleTracks);
          if (defaultSubtitlesEnabled) {
            const defTrack = data.subtitleTracks.find((t: any) => t.default) || data.subtitleTracks[0];
            setSelectedSubtitleId(defTrack.id);
          } else {
            setSelectedSubtitleId('off');
          }
        }
      })
      .catch(() => {});

    return () => {
      isSubscribed = false;
    };
  }, [isOpen, isDrive, driveFileId, driveAuthReady, driveStreamToken, defaultSubtitlesEnabled, activeSource]);

  // Save playback progress to backend. Periodic/seek saves are "silent": they
  // persist the position but skip query invalidation, otherwise the detail page
  // and the whole movie list refetch every few seconds during playback.
  const saveProgress = useCallback(
    async (sec: number, completed: boolean = false, options?: { silent?: boolean }) => {
      if (!activeMovie) return;
      try {
        const safeSec = Math.max(0, Math.floor(sec));
        await api.post(`/sources/movie/${activeMovie.user_movie_id}/progress`, {
          positionSec: safeSec,
          completed,
          sourceId: activeSource?.id || null,
          sourceType: activeSource?.source_type || null,
        });
        if (!options?.silent) {
          queryClient.invalidateQueries({ queryKey: ['movie', activeMovie.user_movie_id] });
          queryClient.invalidateQueries({ queryKey: ['movies'] });
          queryClient.invalidateQueries({ queryKey: ['my-movies'] });
          queryClient.invalidateQueries({ queryKey: ['home'] });
        }
      } catch (err) {
        // Ignore sync error
      }
    },
    [activeMovie, activeSource, queryClient]
  );

  // Native media element event bridge.
  // Vidstack clamps currentTime to seekableEnd(), which is 0 for growing/
  // transcoded Drive streams. The native element still has the real clock, so
  // the UI, scrubber, play state and progress sync all read from it directly.
  useEffect(() => {
    if (!isOpen || !isDrive || !driveFileId || !progressReady) return;
    const container = containerRef.current;
    if (!container) return;

    let video: HTMLVideoElement | null = null;
    let retryTimer: ReturnType<typeof setInterval> | null = null;

    const absoluteFromVideo = () => {
      const native = video && Number.isFinite(video.currentTime) ? video.currentTime : 0;
      return requiresTranscode
        ? Math.min(runtimeSec, streamStartSec + native)
        : Math.min(runtimeSec, native);
    };

    const updateBuffered = () => {
      if (!video || video.buffered.length === 0) return;
      const nativeEnd = video.buffered.end(video.buffered.length - 1);
      setBufferedSec(Math.min(runtimeSec, (requiresTranscode ? streamStartSec : 0) + nativeEnd));
    };

    const onTimeUpdate = () => {
      const absolute = absoluteFromVideo();
      currentSecRef.current = absolute;
      setCurrentPlaybackSec(absolute);
      updateBuffered();
    };

    const onPlay = () => {
      shouldResumePlaybackRef.current = true;
      setIsPlaying(true);
    };

    const onPlaying = () => {
      isSwitchingSourceRef.current = false;
      setIsPlaying(true);
      setIsBuffering(false);
      setIsAudioSwitching(false);
      setShowWeakNetworkHint(false);
      streamRecoveryAttemptsRef.current = 0;
      if (bufferTimerRef.current) clearTimeout(bufferTimerRef.current);
      // Touch devices emit no pointer-move, so arm the auto-hide here; a tap
      // on the stage brings the controls back.
      if (isMobileOrTablet) {
        if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
        controlsTimeoutRef.current = setTimeout(() => setControlsVisible(false), 3500);
      }
    };

    const onPause = () => {
      setIsPlaying(false);
      if (isSwitchingSourceRef.current) return;
      shouldResumePlaybackRef.current = false;
      const sec = Math.floor(absoluteFromVideo());
      if (sec > 0) saveProgress(sec, false, { silent: true });
    };

    const onWaiting = () => {
      setIsBuffering(true);
      // A seek / quality / audio switch intentionally restarts the stream and
      // can take several seconds; that is not a weak connection. Only arm the
      // warning for a genuine stall during uninterrupted playback.
      if (isSwitchingSourceRef.current) return;
      if (bufferTimerRef.current) clearTimeout(bufferTimerRef.current);
      bufferTimerRef.current = setTimeout(() => {
        setShowWeakNetworkHint(true);
      }, 8000);
    };

    const onEnded = () => {
      setIsPlaying(false);
      const absolute = absoluteFromVideo();
      if (absolute >= runtimeSec - 15) {
        saveProgress(runtimeSec, true);
      }
    };

    const onLoaded = () => {
      if (!video) return;
      try {
        video.volume = Math.max(0, Math.min(1, volume / 100));
        video.muted = isMuted || volume === 0;
        video.playbackRate = playbackSpeed;
      } catch {}

      try {
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          setVideoAspect(video.videoWidth / video.videoHeight);
        }
      } catch {}

      // Direct range streams are truly seekable, so resume there once metadata
      // is available. Transcoded streams already started at streamStartSec via
      // the backend 't' parameter.
      if (!requiresTranscode && streamStartSec > 0 && !initialSeekDoneRef.current) {
        try {
          video.currentTime = streamStartSec;
          initialSeekDoneRef.current = true;
        } catch {}
      }

      if (shouldResumePlaybackRef.current) {
        // Programmatic resume after a seek/quality switch happens outside the
        // original click gesture, so Chrome may reject unmuted autoplay. Retry
        // muted (always allowed) and restore the user's audio state immediately.
        const resume = async () => {
          try {
            await video!.play();
          } catch {
            try {
              video!.muted = true;
              await video!.play();
              video!.muted = isMuted || volume === 0;
            } catch {}
          }
        };
        resume();
      }
    };

    const onSeeked = () => {
      updateBuffered();
      if (!requiresTranscode) {
        const absolute = absoluteFromVideo();
        currentSecRef.current = absolute;
        setCurrentPlaybackSec(absolute);
      }
    };

    const onProgress = () => {
      updateBuffered();
      // Data is flowing again — a prior stall warning is stale.
      if (bufferTimerRef.current) {
        clearTimeout(bufferTimerRef.current);
        bufferTimerRef.current = null;
      }
      setShowWeakNetworkHint(false);
    };

    const onError = () => {
      if (isSwitchingSourceRef.current || !isOpen) return;
      if (streamRecoveryAttemptsRef.current < 2) {
        streamRecoveryAttemptsRef.current += 1;
        setIsBuffering(true);
        setTimeout(() => setPlayerKey((k) => k + 1), 1000);
      } else {
        setIsBuffering(false);
        setStreamError('Playback interrupted due to a network timeout or connection drop. You can retry or switch to Data Saver (480p SD).');
      }
    };

    const attach = (element: HTMLVideoElement) => {
      video = element;
      nativeVideoRef.current = element;
      element.addEventListener('timeupdate', onTimeUpdate);
      element.addEventListener('play', onPlay);
      element.addEventListener('playing', onPlaying);
      element.addEventListener('pause', onPause);
      element.addEventListener('waiting', onWaiting);
      element.addEventListener('ended', onEnded);
      element.addEventListener('loadedmetadata', onLoaded);
      element.addEventListener('canplay', onLoaded);
      element.addEventListener('seeked', onSeeked);
      element.addEventListener('progress', onProgress);
      element.addEventListener('error', onError);
      if (element.readyState >= 1) onLoaded();
    };

    const findAndAttach = () => {
      const element = container.querySelector('video') as HTMLVideoElement | null;
      if (element) {
        attach(element);
        return true;
      }
      return false;
    };

    if (!findAndAttach()) {
      retryTimer = setInterval(() => {
        if (findAndAttach() && retryTimer) {
          clearInterval(retryTimer);
          retryTimer = null;
        }
      }, 150);
    }

    return () => {
      if (retryTimer) clearInterval(retryTimer);
      if (video) {
        video.removeEventListener('timeupdate', onTimeUpdate);
        video.removeEventListener('play', onPlay);
        video.removeEventListener('playing', onPlaying);
        video.removeEventListener('pause', onPause);
        video.removeEventListener('waiting', onWaiting);
        video.removeEventListener('ended', onEnded);
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('canplay', onLoaded);
        video.removeEventListener('seeked', onSeeked);
        video.removeEventListener('progress', onProgress);
        video.removeEventListener('error', onError);
      }
      nativeVideoRef.current = null;
    };
  }, [
    isOpen,
    isDrive,
    driveFileId,
    progressReady,
    playerKey,
    requiresTranscode,
    streamStartSec,
    runtimeSec,
    isMuted,
    volume,
    playbackSpeed,
    saveProgress,
  ]);

  // The Vidstack store reports 0 for non-seekable (growing) Drive streams, so
  // always read directly from the native <video> element for timing/controls.
  const getNativeVideo = useCallback((): HTMLVideoElement | null => {
    return nativeVideoRef.current || (containerRef.current?.querySelector('video') as HTMLVideoElement | null) || null;
  }, []);

  // Absolute timeline position (0 .. runtimeSec), accounting for the offset at
  // which a transcoded FFmpeg stream was started.
  const getCurrentAbsoluteSec = useCallback((): number => {
    const video = getNativeVideo();
    if (video && Number.isFinite(video.currentTime)) {
      return requiresTranscode
        ? Math.min(runtimeSec, streamStartSec + video.currentTime)
        : Math.min(runtimeSec, video.currentTime);
    }
    return currentSecRef.current;
  }, [getNativeVideo, requiresTranscode, runtimeSec, streamStartSec]);

  const commitSeek = useCallback((targetSec: number, autoplay: boolean = true) => {
    const target = Math.max(0, Math.min(runtimeSec, Math.floor(targetSec || 0)));
    currentSecRef.current = target;
    setCurrentPlaybackSec(target);
    setStreamStartSec(target);
    initialSeekDoneRef.current = true;
    shouldResumePlaybackRef.current = autoplay;
    saveProgress(target, false, { silent: true });

    if (requiresTranscode) {
      // The FFmpeg output is a non-seekable fragmented MP4. Restart the stream
      // at the requested timestamp instead of trying to seek the element.
      isSwitchingSourceRef.current = true;
      setIsBuffering(true);
      setPlayerKey((k) => k + 1);
      return;
    }

    const video = getNativeVideo();
    if (video) {
      try {
        video.currentTime = target;
        if (autoplay) video.play().catch(() => {});
      } catch {}
    } else if (vidstackPlayerRef.current) {
      try {
        vidstackPlayerRef.current.currentTime = target;
      } catch {}
    }
  }, [getNativeVideo, requiresTranscode, runtimeSec, saveProgress]);

  // Audio track switcher
  const handleSelectAudioTrack = useCallback((trackIndex: number, trackLang?: string) => {
    const video = getNativeVideo();
    const wasPlaying = video ? !video.paused : true;
    const safePos = Math.max(0, Math.floor(getCurrentAbsoluteSec()));

    setSelectedAudioIndex(trackIndex);
    setAudioMenuAnchor(null);
    setIsAudioSwitching(true);
    setStreamError(null);
    setIsBuffering(true);
    isSwitchingSourceRef.current = true;
    shouldResumePlaybackRef.current = wasPlaying;

    if (trackLang) {
      try {
        localStorage.setItem('yourcinema_preferred_audio_lang', trackLang);
      } catch {}
    }

    currentSecRef.current = safePos;
    setCurrentPlaybackSec(safePos);
    setStreamStartSec(safePos);
    initialSeekDoneRef.current = true;
    setPlayerKey((k) => k + 1);

    if (safePos > 0) {
      saveProgress(safePos, false, { silent: true });
    }
  }, [getCurrentAbsoluteSec, getNativeVideo, saveProgress]);

  // Stream quality switcher (Optimized transcode / weak internet / data saver presets)
  const handleSelectQuality = useCallback((quality: 'auto' | '1080p' | '720p' | '480p' | '360p' | 'direct') => {
    const video = getNativeVideo();
    const wasPlaying = video ? !video.paused : true;
    const safePos = Math.max(0, Math.floor(getCurrentAbsoluteSec()));

    setStreamQuality(quality);
    setQualityMenuAnchor(null);
    setStreamError(null);
    setIsBuffering(true);
    setShowWeakNetworkHint(false);
    isSwitchingSourceRef.current = true;
    shouldResumePlaybackRef.current = wasPlaying;

    try {
      localStorage.setItem('yourcinema_stream_quality', quality);
    } catch {}

    currentSecRef.current = safePos;
    setCurrentPlaybackSec(safePos);
    setStreamStartSec(safePos);
    initialSeekDoneRef.current = true;
    setPlayerKey((k) => k + 1);

    if (safePos > 0) {
      saveProgress(safePos, false, { silent: true });
    }
  }, [getCurrentAbsoluteSec, getNativeVideo, saveProgress]);

  // Subtitle track management & Default Subtitles toggle
  const handleToggleDefaultSubtitles = (enabled: boolean) => {
    setDefaultSubtitlesEnabled(enabled);
    try {
      localStorage.setItem('yourcinema_default_subtitles_enabled', String(enabled));
    } catch {}
    if (!enabled) {
      setSelectedSubtitleId('off');
    } else if (embeddedSubtitles.length > 0) {
      const defTrack = embeddedSubtitles.find((t: any) => t.default) || embeddedSubtitles[0];
      setSelectedSubtitleId(defTrack.id);
    } else {
      setSelectedSubtitleId('default');
    }
  };

  const [parsedSubtitleCues, setParsedSubtitleCues] = useState<ParsedSubtitleCue[]>([]);

  const handleSelectSubtitleTrack = (subId: string) => {
    setSelectedSubtitleId(subId);
    setSubtitleMenuAnchor(null);

    // Sync with Vidstack player textTracks
    const player = vidstackPlayerRef.current;
    if (player && (player as any).textTracks) {
      try {
        const tracks = Array.from((player as any).textTracks) as any[];
        tracks.forEach((track) => {
          if (subId === 'off') {
            if (typeof track.setMode === 'function') track.setMode('disabled');
            else track.mode = 'disabled';
          } else {
            const matched = embeddedSubtitles.find((s) => s.id === subId);
            if (matched && (track.label === matched.label || track.language === matched.language)) {
              if (typeof track.setMode === 'function') track.setMode('showing');
              else track.mode = 'showing';
            } else {
              if (typeof track.setMode === 'function') track.setMode('disabled');
              else track.mode = 'disabled';
            }
          }
        });
      } catch {}
    }

    // Sync with native HTML5 video element textTracks
    const video = getNativeVideo();
    if (video && video.textTracks) {
      const selectedTrackIndex = embeddedSubtitles.findIndex((track) => track.id === subId);
      Array.from(video.textTracks).forEach((track, index) => {
        try {
          track.mode = subId !== 'off' && index === selectedTrackIndex ? 'showing' : 'disabled';
        } catch {}
      });
    }
  };

  // Fetch and parse WebVTT cues directly for bulletproof rendering
  useEffect(() => {
    if (!isOpen || !isDrive || selectedSubtitleId === 'off' || embeddedSubtitles.length === 0) {
      setParsedSubtitleCues([]);
      return;
    }

    const activeSub =
      embeddedSubtitles.find((s) => s.id === selectedSubtitleId) ||
      (selectedSubtitleId === 'default' ? embeddedSubtitles[0] : null);

    if (!activeSub?.src) {
      setParsedSubtitleCues([]);
      return;
    }

    let isCancelled = false;
    const subUrl = withDriveStreamToken(activeSub.src);

    fetch(subUrl, { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`Subtitle HTTP error ${res.status}`);
        return res.text();
      })
      .then((vttText) => {
        if (!isCancelled && vttText) {
          const cues = parseWebVTT(vttText);
          setParsedSubtitleCues(cues);
        }
      })
      .catch((err) => {
        console.warn('Subtitle parse error:', err);
      });

    return () => {
      isCancelled = true;
    };
  }, [isOpen, isDrive, selectedSubtitleId, embeddedSubtitles, withDriveStreamToken, playerKey]);

  // Compute active subtitle cue for the current playback second with sync delay compensation
  const activeSubtitleCue = useMemo(() => {
    if (selectedSubtitleId === 'off' || parsedSubtitleCues.length === 0) return null;
    const time = currentPlaybackSec - subtitleDelaySec;
    return parsedSubtitleCues.find((c) => time >= c.start && time <= c.end) || null;
  }, [selectedSubtitleId, parsedSubtitleCues, currentPlaybackSec, subtitleDelaySec]);

  useEffect(() => {
    if (!isOpen || !isDrive) return;
    const selectedTrackIndex = embeddedSubtitles.findIndex((track) => track.id === selectedSubtitleId);
    const video = getNativeVideo();
    const tracks: TextTrack[] = Array.from(video?.textTracks || []);
    tracks.forEach((track, index) => {
      if (track.kind === 'subtitles' || track.kind === 'captions') {
        const isSelected = selectedSubtitleId !== 'off' && (index === selectedTrackIndex || (selectedTrackIndex === -1 && index === 0));
        track.mode = isSelected ? 'showing' : 'disabled';
      }
    });

    const player = vidstackPlayerRef.current;
    if (player && (player as any).textTracks) {
      try {
        const vTracks = Array.from((player as any).textTracks) as any[];
        vTracks.forEach((track) => {
          if (selectedSubtitleId === 'off') {
            if (typeof track.setMode === 'function') track.setMode('disabled');
            else track.mode = 'disabled';
          } else {
            const matched = embeddedSubtitles.find((s) => s.id === selectedSubtitleId);
            if (matched && (track.label === matched.label || track.language === matched.language)) {
              if (typeof track.setMode === 'function') track.setMode('showing');
              else track.mode = 'showing';
            } else {
              if (typeof track.setMode === 'function') track.setMode('disabled');
              else track.mode = 'disabled';
            }
          }
        });
      } catch {}
    }
  }, [embeddedSubtitles, isDrive, isOpen, playerKey, selectedSubtitleId, getNativeVideo]);

  // Playback speed switcher
  const handleSelectSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    setSpeedMenuAnchor(null);
    const video = getNativeVideo();
    if (video) {
      try {
        video.playbackRate = speed;
      } catch {}
    } else if (vidstackPlayerRef.current) {
      try {
        vidstackPlayerRef.current.playbackRate = speed;
      } catch {}
    }
  };

  // Quick 10s skip handlers with visual feedback ripple
  const handleSkipSeconds = useCallback((delta: number) => {
    setSeekFeedback({ type: delta < 0 ? 'rewind' : 'forward', id: Date.now() });
    setTimeout(() => setSeekFeedback(null), 800);

    if (isYouTube && ytPlayerRef.current && typeof ytPlayerRef.current.getCurrentTime === 'function') {
      const cur = ytPlayerRef.current.getCurrentTime() || 0;
      const target = Math.max(0, Math.min(runtimeSec, cur + delta));
      ytPlayerRef.current.seekTo(target, true);
      currentSecRef.current = target;
      setCurrentPlaybackSec(target);
      return;
    }

    const video = getNativeVideo();
    const wasPlaying = video ? !video.paused : true;
    commitSeek(getCurrentAbsoluteSec() + delta, wasPlaying);
  }, [isYouTube, runtimeSec, commitSeek, getCurrentAbsoluteSec, getNativeVideo]);

  // Fullscreen toggle handler with mobile auto-landscape lock
  const handleToggleFullscreen = () => {
    const elem = containerRef.current;
    if (!elem) return;

    if (!document.fullscreenElement) {
      elem
        .requestFullscreen()
        .then(() => {
          setIsFullscreen(true);
          try {
            (screen.orientation as any)?.lock?.('landscape')?.catch?.(() => {});
          } catch {}
        })
        .catch(() => {});
    } else {
      document
        .exitFullscreen()
        .then(() => {
          setIsFullscreen(false);
          try {
            (screen.orientation as any)?.unlock?.();
          } catch {}
        })
        .catch(() => {});
    }
  };

  // Picture in Picture toggle
  const handleTogglePiP = () => {
    const video = getNativeVideo();
    if (video) {
      try {
        if (document.pictureInPictureElement) {
          document.exitPictureInPicture();
        } else {
          video.requestPictureInPicture();
        }
      } catch {}
    }
  };

  // Desktop timeline scrubbing. While dragging we only update the preview;
  // the actual seek (and any FFmpeg restart) happens once on mouse release.
  const previewTimelineScrub = useCallback((clientX: number): number | null => {
    const elem = scrubberContainerRef.current;
    if (!elem) return null;
    const rect = elem.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const targetSec = Math.floor(ratio * runtimeSec);
    dragSeekSecRef.current = targetSec;
    setCurrentPlaybackSec(targetSec);
    return targetSec;
  }, [runtimeSec]);

  const handleTimelinePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const videoAtStart = getNativeVideo();
    const wasPlaying = videoAtStart ? !videoAtStart.paused : true;
    setIsDraggingTimeline(true);
    scrubberContainerRef.current?.classList.add('dragging');
    previewTimelineScrub(e.clientX);

    const handleMove = (moveEvent: PointerEvent) => {
      previewTimelineScrub(moveEvent.clientX);
    };

    const handleUp = () => {
      setIsDraggingTimeline(false);
      scrubberContainerRef.current?.classList.remove('dragging');
      const target = dragSeekSecRef.current;
      dragSeekSecRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      if (target !== null) {
        commitSeek(target, wasPlaying);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const handleTimelineHoverMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPercent(ratio * 100);
    setHoverTimeSec(Math.floor(ratio * runtimeSec));
    setIsHoveringTimeline(true);
  };

  const triggerPlayPauseFeedback = (state: 'play' | 'pause') => {
    if (playPauseTimeoutRef.current) clearTimeout(playPauseTimeoutRef.current);
    setPlayPauseFeedback(state);
    playPauseTimeoutRef.current = setTimeout(() => {
      setPlayPauseFeedback(null);
    }, 650);
  };

  const handleTogglePlay = () => {
    const video = getNativeVideo();

    if (video) {
      if (video.paused) {
        triggerPlayPauseFeedback('play');
        video.play().then(() => {
          setIsPlaying(true);
        }).catch(() => {
          if (requiresTranscode && video.currentTime > 0.5) {
            shouldResumePlaybackRef.current = true;
            commitSeek(getCurrentAbsoluteSec(), true);
          }
        });
        setIsPlaying(true);
      } else {
        triggerPlayPauseFeedback('pause');
        video.pause();
        setIsPlaying(false);
      }
      return;
    }

    const player = vidstackPlayerRef.current;
    if (player) {
      if (player.paused) {
        player.play().catch(() => {});
        setIsPlaying(true);
      } else {
        player.pause();
        setIsPlaying(false);
      }
    }
  };

  const handleVolumeChange = (_: any, newVol: number | number[]) => {
    const v = Number(newVol);
    setVolume(v);
    setIsMuted(v === 0);
    const video = getNativeVideo();
    if (video) {
      try {
        video.volume = v / 100;
        video.muted = v === 0;
      } catch {}
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    const video = getNativeVideo();
    if (video) {
      try {
        video.muted = nextMuted;
      } catch {}
    }
  };

  const handleSelectBufferMode = (mode: '50mb' | '10mb') => {
    const video = getNativeVideo();
    const wasPlaying = video ? !video.paused : true;
    const safePos = Math.max(0, Math.floor(getCurrentAbsoluteSec()));
    setBufferChunkMode(mode);
    setBufferMenuAnchor(null);
    try {
      localStorage.setItem('yourcinema_buffer_chunk', mode);
    } catch {}
    currentSecRef.current = safePos;
    setCurrentPlaybackSec(safePos);
    setStreamStartSec(safePos);
    shouldResumePlaybackRef.current = wasPlaying;
    isSwitchingSourceRef.current = true;
    setIsBuffering(true);
    setPlayerKey((k) => k + 1);
  };

  const handlePlayerMouseMove = () => {
    setControlsVisible(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    if (isPlaying && !isDraggingTimeline) {
      controlsTimeoutRef.current = setTimeout(() => {
        setControlsVisible(false);
      }, 3500);
    }
  };

  const handlePlayerMouseLeave = () => {
    if (isPlaying && !isDraggingTimeline) {
      setControlsVisible(false);
    }
  };

  // Touch devices have no pointer-move events, so a tap is the only way to
  // reveal the (now auto-hiding) control bar.
  const getTapZone = (clientX: number, rect: DOMRect): 'left' | 'center' | 'right' => {
    const relX = (clientX - rect.left) / (rect.width || 1);
    if (relX < 0.33) return 'left';
    if (relX > 0.67) return 'right';
    return 'center';
  };

  const toggleControlsVisibility = () => {
    if (!controlsVisible) {
      setControlsVisible(true);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      if (isPlaying) {
        controlsTimeoutRef.current = setTimeout(() => {
          setControlsVisible(false);
        }, 4000);
      }
    } else {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      setControlsVisible(false);
    }
  };

  const handleStageTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMobileOrTablet) {
      // Handled by pointer events on mobile/tablet
      return;
    }
    if (!controlsVisible) {
      setControlsVisible(true);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      if (isPlaying) {
        controlsTimeoutRef.current = setTimeout(() => {
          setControlsVisible(false);
        }, 4000);
      }
      return;
    }
    handleTogglePlay();
  };

  const handleZoneTap = (zone: 'left' | 'center' | 'right') => {
    if (zone === 'center') {
      if (tapTimeoutRef.current) {
        clearTimeout(tapTimeoutRef.current);
        tapTimeoutRef.current = null;
      }
      lastTapRef.current = null;
      handleTogglePlay();
      return;
    }

    const now = Date.now();
    if (lastTapRef.current && lastTapRef.current.zone === zone && now - lastTapRef.current.time < 300) {
      if (tapTimeoutRef.current) {
        clearTimeout(tapTimeoutRef.current);
        tapTimeoutRef.current = null;
      }
      lastTapRef.current = null;
      handleSkipSeconds(zone === 'right' ? 10 : -10);
      return;
    }

    lastTapRef.current = { time: now, zone };
    if (tapTimeoutRef.current) clearTimeout(tapTimeoutRef.current);
    tapTimeoutRef.current = setTimeout(() => {
      toggleControlsVisibility();
      lastTapRef.current = null;
      tapTimeoutRef.current = null;
    }, 300);
  };

  const handleMobilePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobileOrTablet || !e.isPrimary) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    const rect = e.currentTarget.getBoundingClientRect();
    const zone = getTapZone(e.clientX, rect);
    touchGestureRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      zone,
      mode: 'pending',
      moved: false,
      initialValue: zone === 'left' ? brightness : volume,
      containerHeight: rect.height || 300,
    };
  };

  const handleMobilePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobileOrTablet || !e.isPrimary || !touchGestureRef.current) return;
    const gesture = touchGestureRef.current;
    const dx = e.clientX - gesture.startX;
    const dy = e.clientY - gesture.startY;

    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      gesture.moved = true;
    }

    if (gesture.mode === 'pending') {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.1) {
        if (gesture.zone === 'left') {
          gesture.mode = 'brightness';
        } else if (gesture.zone === 'right') {
          gesture.mode = 'volume';
        } else {
          gesture.mode = 'ignore';
        }
      } else if (Math.abs(dx) > 15) {
        gesture.mode = 'ignore';
      }
    }

    if (gesture.mode === 'brightness') {
      const deltaPct = (-dy / (gesture.containerHeight * 0.55)) * 100;
      const nextBrightness = Math.round(Math.max(20, Math.min(150, gesture.initialValue + deltaPct)));
      setBrightness(nextBrightness);
      if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
      setGestureFeedback({ type: 'brightness', value: nextBrightness });
    } else if (gesture.mode === 'volume') {
      const deltaPct = (-dy / (gesture.containerHeight * 0.55)) * 100;
      const nextVol = Math.round(Math.max(0, Math.min(100, gesture.initialValue + deltaPct)));
      handleVolumeChange(null, nextVol);
      if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
      setGestureFeedback({ type: 'volume', value: nextVol });
    }
  };

  const handleMobilePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobileOrTablet || !e.isPrimary) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    lastTouchEndRef.current = Date.now();
    const gesture = touchGestureRef.current;
    touchGestureRef.current = null;
    if (!gesture) return;

    if (gesture.mode === 'brightness' || gesture.mode === 'volume') {
      if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
      gestureTimeoutRef.current = setTimeout(() => {
        setGestureFeedback(null);
      }, 900);
      return;
    }

    if (!gesture.moved) {
      handleZoneTap(gesture.zone);
    }
  };

  const handleMobilePointerCancel = () => {
    touchGestureRef.current = null;
    if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
    setGestureFeedback(null);
  };

  // Keyboard hotkeys handler (Jellyfin / Plex shortcuts)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore key events if user is typing in timestamp text field
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      switch (e.key) {
        case ' ':
        case 'k':
        case 'K':
          e.preventDefault();
          handleTogglePlay();
          break;
        case 'ArrowLeft':
        case 'j':
        case 'J':
          e.preventDefault();
          handleSkipSeconds(-10);
          break;
        case 'ArrowRight':
        case 'l':
        case 'L':
          e.preventDefault();
          handleSkipSeconds(10);
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          handleToggleFullscreen();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          handleToggleMute();
          break;
        case 'i':
        case 'I':
          e.preventDefault();
          setShowStatsForNerds((v) => !v);
          break;
        case '?':
          e.preventDefault();
          setShowShortcutsHelp((v) => !v);
          break;
        case 'Escape':
          if (showStatsForNerds) setShowStatsForNerds(false);
          if (showShortcutsHelp) setShowShortcutsHelp(false);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleSkipSeconds, handleTogglePlay, handleToggleMute, handleToggleFullscreen, showStatsForNerds, showShortcutsHelp]);

  // YouTube IDs and embed URLs
  const ytRawUrl = activeSource?.external_url || activeMovie?.trailer_url || '';
  const ytId = extractYouTubeId(ytRawUrl);
  const ytEmbedUrl = ytId ? getYouTubeEmbedUrl(ytId, initialSec) : null;
  const ytContainerId = activeMovie ? `yt-embed-player-${activeMovie.user_movie_id}` : 'yt-embed-player';

  // YouTube player init
  useEffect(() => {
    if (!isOpen || !isYouTube || !ytId) return;

    let isSubscribed = true;
    let checkInterval: any = null;

    if (typeof window !== 'undefined' && !window.YT) {
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
    }

    const initYt = () => {
      if (!isSubscribed) return;
      const elem = document.getElementById(ytContainerId);
      if (!elem || !window.YT?.Player) return;

      try {
        if (ytPlayerRef.current) {
          try {
            ytPlayerRef.current.destroy();
          } catch (e) {}
          ytPlayerRef.current = null;
        }

        const player = new window.YT.Player(ytContainerId, {
          events: {
            onReady: (event: any) => {
              if (!isSubscribed) return;
              ytPlayerRef.current = event.target;
              try {
                const target = currentSecRef.current || initialSec;
                if (target > 0) {
                  event.target.seekTo(target, true);
                }
                event.target.playVideo();
              } catch (e) {}
            },
            onStateChange: (event: any) => {
              if (!isSubscribed) return;
              try {
                const cur = event.target.getCurrentTime();
                if (typeof cur === 'number' && !isNaN(cur)) {
                  currentSecRef.current = Math.floor(cur);
                }
              } catch (e) {}
              if (event.data === window.YT.PlayerState.PAUSED) {
                if (currentSecRef.current > 0) {
                  saveProgress(currentSecRef.current, false, { silent: true });
                }
              }
              if (event.data === window.YT.PlayerState.ENDED) {
                saveProgress(runtimeSec, true);
              }
            },
          },
        });
        ytPlayerRef.current = player;
      } catch (e) {}
    };

    if (window.YT?.Player) {
      const t = setTimeout(initYt, 100);
      return () => {
        isSubscribed = false;
        clearTimeout(t);
      };
    } else {
      checkInterval = setInterval(() => {
        if (window.YT?.Player) {
          clearInterval(checkInterval);
          initYt();
        }
      }, 250);

      const timeout = setTimeout(() => {
        if (checkInterval) clearInterval(checkInterval);
      }, 5000);

      return () => {
        isSubscribed = false;
        if (checkInterval) clearInterval(checkInterval);
        clearTimeout(timeout);
      };
    }
  }, [isOpen, isYouTube, ytId, ytContainerId, playerKey]);

  // Periodic timer for backend sync (skips paused playback — nothing changed)
  useEffect(() => {
    if (!isOpen || !activeMovie) return;

    const saveTimer = setInterval(() => {
      if (currentSecRef.current <= 0) return;
      const video = nativeVideoRef.current;
      if (video ? video.paused : !isYouTube) return;
      saveProgress(currentSecRef.current, false, { silent: true });
    }, 10000);

    return () => {
      clearInterval(saveTimer);
    };
  }, [isOpen, activeMovie, saveProgress, isYouTube]);

  // Size the video stage to the stream's real aspect ratio. This keeps the
  // custom control bar and subtitle overlay attached to the picture instead of
  // floating at the bottom of a tall letterboxed screen (very noticeable on a
  // phone in portrait).
  useEffect(() => {
    if (!isOpen || !isDrive || !stageHost) return;
    const host = stageHost;

    const compute = () => {
      const availW = host.clientWidth;
      const availH = host.clientHeight;
      if (!availW || !availH) return;
      const aspect = videoAspect > 0.2 && Number.isFinite(videoAspect) ? videoAspect : 16 / 9;
      let width = availW;
      let height = width / aspect;
      if (height > availH) {
        height = availH;
        width = height * aspect;
      }
      const nw = Math.max(1, Math.round(width));
      const nh = Math.max(1, Math.round(height));
      setStageSize((prev) => (prev && prev.width === nw && prev.height === nh ? prev : { width: nw, height: nh }));
    };

    compute();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(compute) : null;
    ro?.observe(host);
    window.addEventListener('resize', compute);
    window.addEventListener('orientationchange', compute);
    document.addEventListener('fullscreenchange', compute);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', compute);
      window.removeEventListener('orientationchange', compute);
      document.removeEventListener('fullscreenchange', compute);
    };
  }, [isOpen, isDrive, stageHost, videoAspect, playerKey]);

  // The media element may finish loading before/after the event bridge attaches;
  // read the real frame size from it as soon as it is available.
  useEffect(() => {
    if (!isOpen || !isDrive) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    let attempts = 0;
    const readAspect = () => {
      const video = getNativeVideo();
      if (video && video.videoWidth > 0 && video.videoHeight > 0) {
        const next = video.videoWidth / video.videoHeight;
        setVideoAspect((prev) => (Math.abs(prev - next) < 0.001 ? prev : next));
        if (timer) { clearInterval(timer); timer = null; }
      }
      if (++attempts > 240 && timer) { clearInterval(timer); timer = null; }
    };
    readAspect();
    if (!timer) timer = setInterval(readAspect, 250);
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isOpen, isDrive, playerKey, getNativeVideo]);

  if (!isOpen || !activeMovie) return null;

  const handleClose = () => {
    try {
      if (isYouTube && ytPlayerRef.current && typeof ytPlayerRef.current.getCurrentTime === 'function') {
        const t = ytPlayerRef.current.getCurrentTime();
        if (typeof t === 'number' && !isNaN(t) && t >= 0) {
          saveProgress(Math.floor(t), false, { silent: true });
        }
      } else if (currentSecRef.current > 0) {
        saveProgress(currentSecRef.current, false, { silent: true });
      }
    } catch (e) {}

    try {
      if (ytPlayerRef.current) {
        ytPlayerRef.current.destroy();
      }
    } catch (e) {}
    ytPlayerRef.current = null;

    if (seekRetryTimerRef.current) {
      clearTimeout(seekRetryTimerRef.current);
      seekRetryTimerRef.current = null;
    }

    setIsEditingTime(false);
    setAudioMenuAnchor(null);
    setSubtitleMenuAnchor(null);
    setStreamError(null);
    setIsAudioSwitching(false);
    closePlayer();
  };

  const handleSaveTimeInput = () => {
    const parsed = parsePlaybackInput(timeInputValue);
    if (parsed !== null && parsed >= 0) {
      const video = getNativeVideo();
      commitSeek(parsed, video ? !video.paused : true);
      setIsEditingTime(false);
    }
  };

  const handleStartOver = () => {
    setIsEditingTime(false);
    if (isYouTube && ytPlayerRef.current && typeof ytPlayerRef.current.seekTo === 'function') {
      currentSecRef.current = 0;
      setCurrentPlaybackSec(0);
      saveProgress(0, false, { silent: true });
      try {
        ytPlayerRef.current.seekTo(0, true);
        ytPlayerRef.current.playVideo();
      } catch (e) {}
      return;
    }
    commitSeek(0);
  };

  const handleMarkFinished = () => {
    currentSecRef.current = runtimeSec;
    saveProgress(runtimeSec, true);
  };

  const effectiveAudioTracks: AudioTrackInfo[] = audioTracks;
  const hasMultipleAudio = effectiveAudioTracks.length > 1;

  const activeAudioTrack = effectiveAudioTracks.find((t) => t.index === selectedAudioIndex) || effectiveAudioTracks[0];
  const activeAudioLabel = activeAudioTrack?.label || 'Default Audio';

  const buildStreamSrc = (): string => {
    if (!driveFileId) return '';
    const params = new URLSearchParams();
    params.set('chunk', bufferChunkMode);
    if (selectedAudioIndex > 0) {
      params.set('audioIndex', String(selectedAudioIndex));
    }
    // Only transcoded streams receive 't'; FFmpeg restarts at this timestamp.
    // Direct range streams use native currentTime seeking instead.
    if (requiresTranscode && streamStartSec > 0) {
      params.set('t', String(Math.floor(streamStartSec)));
    }
    if (forceDirect) {
      params.set('quality', 'direct');
    } else if (streamQuality !== 'auto') {
      params.set('quality', streamQuality);
    }
    if (audioDelaySec !== 0) {
      params.set('audioOffset', String(audioDelaySec));
    }
    const qs = params.toString();
    return withDriveStreamToken(
      `/api/sources/drive/${driveFileId}/stream${qs ? `?${qs}` : ''}`
    );
  };

  const streamSrc = buildStreamSrc();
  // Stable source object: only create a new object when the URL truly changes,
  // otherwise Vidstack reloads the media element on unrelated re-renders.
  if (mediaSrcRef.current.src !== streamSrc) {
    mediaSrcRef.current = { src: streamSrc, type: 'video/mp4' };
  }
  const mediaSrc = mediaSrcRef.current;

  // Dynamic Theme Colors: Jellyfin Cyan/Purple vs Plex Amber/Gold
  const themeStyles = {
    jellyfin: {
      accentColor: '#00A4DC',
      secondaryAccent: '#AA5CC3',
      headerBg: 'linear-gradient(135deg, #0B0E17 0%, #151B2B 100%)',
      dialogBorder: '1px solid rgba(0, 164, 220, 0.35)',
      badgeBg: 'rgba(0, 164, 220, 0.2)',
      badgeText: '#00A4DC',
      glow: '0 0 20px rgba(0, 164, 220, 0.4)',
    },
    plex: {
      accentColor: '#E5A00D',
      secondaryAccent: '#F5C518',
      headerBg: 'linear-gradient(135deg, #0D0E12 0%, #1F232A 100%)',
      dialogBorder: '1px solid rgba(229, 160, 13, 0.35)',
      badgeBg: 'rgba(229, 160, 13, 0.2)',
      badgeText: '#E5A00D',
      glow: '0 0 20px rgba(229, 160, 13, 0.4)',
    },
  }[playerThemeMode];

  // Controls stay interactive while paused even if the auto-hide timer fired.
  const controlsInteractive = controlsVisible || !isPlaying;

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      maxWidth="xl"
      fullWidth
      fullScreen={isMobileOrTablet}
      PaperProps={{
        ref: containerRef,
        sx: {
          backgroundColor: '#05070D',
          border: isMobileOrTablet ? 'none' : themeStyles.dialogBorder,
          overflow: 'hidden',
          borderRadius: isMobileOrTablet ? 0 : 3,
          boxShadow: isMobileOrTablet ? 'none' : '0 24px 60px rgba(0, 0, 0, 0.95)',
          height: isMobileOrTablet || isFullscreen ? '100dvh' : 'min(88vh, calc(100vh - 40px))',
          maxHeight: isMobileOrTablet || isFullscreen ? '100dvh' : 'min(88vh, calc(100vh - 40px))',
          display: 'flex',
          flexDirection: 'column',
          transition: 'all 0.3s ease',
          m: isMobileOrTablet || isFullscreen ? 0 : '16px auto',
        },
      }}
    >
      {/* Jellyfin & Plex Top OSD Header Bar */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: { xs: 1.5, sm: 2.5 },
          py: 1.2,
          background: themeStyles.headerBg,
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          zIndex: 10,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', minWidth: 0 }}>
          {/* Player Theme Indicator Badge */}
          <Chip
            avatar={<TvIcon sx={{ color: `${themeStyles.accentColor} !important`, fontSize: '14px !important' }} />}
            label={playerThemeMode === 'jellyfin' ? 'Video Player' : (playerThemeMode === 'plex' ? 'Plex Cinema Player' : 'Ultra HD Player')}
            size="small"
            sx={{
              display: { xs: 'none', sm: 'inline-flex' },
              height: 22,
              fontSize: '0.72rem',
              backgroundColor: themeStyles.badgeBg,
              color: themeStyles.badgeText,
              fontWeight: 800,
              letterSpacing: '0.3px',
              border: `1px solid ${themeStyles.accentColor}40`,
            }}
          />

          <Typography
            variant="subtitle1"
            noWrap
            sx={{
              color: '#F8FAFC',
              fontWeight: 800,
              fontSize: { xs: '0.95rem', sm: '1.1rem' },
              maxWidth: { xs: '180px', sm: '320px', md: '450px' },
              fontFamily: '"Outfit", "Inter", sans-serif',
            }}
          >
            {activeMovie.title}
          </Typography>

          {activeMovie.release_date && (
            <Chip
              label={activeMovie.release_date.substring(0, 4)}
              size="small"
              sx={{ display: { xs: 'none', sm: 'inline-flex' }, height: 20, fontSize: '0.68rem', backgroundColor: 'rgba(255,255,255,0.08)', color: '#CBD5E1', fontWeight: 700 }}
            />
          )}

          {isOtt && activeSource && (
            <OttBadge providerName={activeSource.provider_name} providerIcon={activeSource.provider_icon} size="small" />
          )}

          {isDrive && streamQuality !== 'auto' && (
            <Chip
              label={
                streamQuality === 'direct'
                  ? directQualityLabel
                  : `${streamQuality} Stream`
              }
              size="small"
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                height: 22,
                fontSize: '0.72rem',
                backgroundColor: themeStyles.badgeBg,
                color: themeStyles.badgeText,
                fontWeight: 700,
                border: `1px solid ${themeStyles.accentColor}30`,
              }}
            />
          )}

          {isDrive && isAudioSwitching && (
            <Chip
              icon={<CircularProgress size={10} sx={{ color: `${themeStyles.accentColor} !important` }} />}
              label="Switching audio track..."
              size="small"
              sx={{
                height: 22,
                fontSize: '0.72rem',
                backgroundColor: 'rgba(229, 169, 60, 0.2)',
                color: '#E5A93C',
                fontWeight: 700,
              }}
            />
          )}

          {isDrive && isBuffering && (
            <Chip
              icon={<CircularProgress size={10} sx={{ color: '#F59E0B !important' }} />}
              label="Buffering..."
              size="small"
              sx={{
                height: 22,
                fontSize: '0.72rem',
                backgroundColor: 'rgba(245, 158, 11, 0.2)',
                color: '#F59E0B',
                fontWeight: 700,
              }}
            />
          )}

          {isYouTube && (
            <Chip
              icon={<MovieIcon sx={{ fontSize: '13px !important', color: '#EF4444 !important' }} />}
              label={activeSource?.source_type === 'youtube' ? 'YouTube Stream' : 'Trailer'}
              size="small"
              sx={{ height: 22, fontSize: '0.72rem', backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#F87171', fontWeight: 700 }}
            />
          )}
        </Box>

        {/* Right Header Action Icons */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
          {/* Start Over */}
          <Tooltip title="Start Over from 0:00">
            <IconButton
              size="small"
              onClick={handleStartOver}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                color: '#94A3B8',
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                '&:hover': { color: '#FFF', backgroundColor: 'rgba(255, 255, 255, 0.15)' },
              }}
            >
              <RestartAltIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          {/* Mark Finished */}
          <Tooltip title="Mark movie as watched & completed">
            <IconButton
              size="small"
              onClick={handleMarkFinished}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                color: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                '&:hover': { color: '#34D399', backgroundColor: 'rgba(16, 185, 129, 0.25)' },
              }}
            >
              <CheckCircleIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          {/* Mobile / Tablet Vertical View Adaptor */}
          {isMobileOrTablet && (
            <Tooltip title={viewMode === 'contain' ? 'Fit View' : (viewMode === 'vertical-fit' ? 'Vertical View' : 'Fill Screen')}>
              <IconButton
                size="small"
                onClick={() => setViewMode(viewMode === 'contain' ? 'vertical-fit' : (viewMode === 'vertical-fit' ? 'fill' : 'contain'))}
                sx={{
                  color: themeStyles.accentColor,
                  backgroundColor: themeStyles.badgeBg,
                  '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.15)' },
                }}
              >
                <StayCurrentPortraitIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          )}

          {/* Stats for Nerds Toggle */}
          <Tooltip title="Stats for Nerds / Playback Diagnostics (Key: I)">
            <IconButton
              size="small"
              onClick={() => setShowStatsForNerds((v) => !v)}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                color: showStatsForNerds ? themeStyles.accentColor : '#94A3B8',
                backgroundColor: showStatsForNerds ? themeStyles.badgeBg : 'rgba(255, 255, 255, 0.08)',
                '&:hover': { color: '#FFF', backgroundColor: 'rgba(255, 255, 255, 0.15)' },
              }}
            >
              <InfoOutlinedIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          {/* Keyboard Shortcuts Help */}
          <Tooltip title="Keyboard Shortcuts Guide (Key: ?)">
            <IconButton
              size="small"
              onClick={() => setShowShortcutsHelp((v) => !v)}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                color: showShortcutsHelp ? themeStyles.accentColor : '#94A3B8',
                backgroundColor: showShortcutsHelp ? themeStyles.badgeBg : 'rgba(255, 255, 255, 0.08)',
                '&:hover': { color: '#FFF', backgroundColor: 'rgba(255, 255, 255, 0.15)' },
              }}
            >
              <HelpOutlineIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          {/* Close Player Icon */}
          <IconButton
            onClick={handleClose}
            size="small"
            sx={{
              color: '#94A3B8',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              '&:hover': { color: '#FFF', backgroundColor: 'rgba(239, 68, 68, 0.7)' },
              p: 0.8,
            }}
            aria-label="Close"
          >
            <CloseIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Box>
      </Box>

      {/* Popover Menus for Bottom Controls */}
      {/* Playback Speed Menu */}
      <Menu
        anchorEl={speedMenuAnchor}
        open={Boolean(speedMenuAnchor)}
        onClose={() => setSpeedMenuAnchor(null)}
        PaperProps={{
          sx: { backgroundColor: '#0B1120', border: `1px solid ${themeStyles.accentColor}40`, color: '#FFF', minWidth: 140, borderRadius: 2 },
        }}
      >
        <Typography variant="caption" sx={{ px: 2, py: 0.5, color: '#94A3B8', fontWeight: 700, display: 'block' }}>
          PLAYBACK SPEED
        </Typography>
        <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />
        {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((s) => (
          <MenuItem key={s} selected={playbackSpeed === s} onClick={() => handleSelectSpeed(s)} sx={{ fontSize: '12px', py: 0.6 }}>
            <Typography variant="body2" sx={{ fontSize: '12px', color: playbackSpeed === s ? themeStyles.accentColor : '#F8FAFC', fontWeight: playbackSpeed === s ? 700 : 500 }}>
              {s === 1.0 ? 'Normal (1x)' : `${s}x`}
            </Typography>
            {playbackSpeed === s && <CheckIcon sx={{ fontSize: 14, color: themeStyles.accentColor, ml: 1 }} />}
          </MenuItem>
        ))}
      </Menu>

      {/* Stream Quality Menu */}
      <Menu
        anchorEl={qualityMenuAnchor}
        open={Boolean(qualityMenuAnchor)}
        onClose={() => setQualityMenuAnchor(null)}
        PaperProps={{
          sx: {
            backgroundColor: '#0B1120',
            border: `1px solid ${themeStyles.accentColor}40`,
            color: '#FFF',
            minWidth: 260,
            borderRadius: 2,
          },
        }}
      >
        <Typography variant="caption" sx={{ px: 2, py: 0.5, color: '#94A3B8', fontWeight: 700, display: 'block' }}>
          STREAM QUALITY / BANDWIDTH PRESETS
        </Typography>
        <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />

        <MenuItem selected={streamQuality === 'auto'} onClick={() => handleSelectQuality('auto')} sx={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', py: 0.8 }}>
          <Box>
            <Typography variant="body2" sx={{ fontSize: '12px', color: streamQuality === 'auto' ? themeStyles.accentColor : '#F8FAFC', fontWeight: streamQuality === 'auto' ? 700 : 500 }}>
              ⚡ Auto (Fast Load & Smooth Stream)
            </Typography>
            <Typography variant="caption" sx={{ fontSize: '10px', color: '#94A3B8' }}>
              Adapts for weak & fast connections
            </Typography>
          </Box>
          {streamQuality === 'auto' && <CheckIcon sx={{ fontSize: 15, color: themeStyles.accentColor, ml: 1.5 }} />}
        </MenuItem>

        <MenuItem selected={streamQuality === '720p'} onClick={() => handleSelectQuality('720p')} sx={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', py: 0.8 }}>
          <Box>
            <Typography variant="body2" sx={{ fontSize: '12px', color: streamQuality === '720p' ? '#34D399' : '#F8FAFC', fontWeight: streamQuality === '720p' ? 700 : 500 }}>
              🎬 720p HD (Balanced & Crisp)
            </Typography>
            <Typography variant="caption" sx={{ fontSize: '10px', color: '#94A3B8' }}>
              Ideal for normal broadband/WiFi
            </Typography>
          </Box>
          {streamQuality === '720p' && <CheckIcon sx={{ fontSize: 15, color: '#34D399', ml: 1.5 }} />}
        </MenuItem>

        <MenuItem selected={streamQuality === '1080p'} onClick={() => handleSelectQuality('1080p')} sx={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', py: 0.8 }}>
          <Box>
            <Typography variant="body2" sx={{ fontSize: '12px', color: streamQuality === '1080p' ? '#38BDF8' : '#F8FAFC', fontWeight: streamQuality === '1080p' ? 700 : 500 }}>
              📺 1080p Full HD (High Quality)
            </Typography>
            <Typography variant="caption" sx={{ fontSize: '10px', color: '#94A3B8' }}>
              Maximum fidelity transcode
            </Typography>
          </Box>
          {streamQuality === '1080p' && <CheckIcon sx={{ fontSize: 15, color: '#38BDF8', ml: 1.5 }} />}
        </MenuItem>

        <MenuItem selected={streamQuality === '480p'} onClick={() => handleSelectQuality('480p')} sx={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', py: 0.8 }}>
          <Box>
            <Typography variant="body2" sx={{ fontSize: '12px', color: streamQuality === '480p' ? '#F59E0B' : '#F8FAFC', fontWeight: streamQuality === '480p' ? 700 : 500 }}>
              📶 480p SD (Weak Connection)
            </Typography>
            <Typography variant="caption" sx={{ fontSize: '10px', color: '#F59E0B' }}>
              Buffers instantly on slow internet
            </Typography>
          </Box>
          {streamQuality === '480p' && <CheckIcon sx={{ fontSize: 15, color: '#F59E0B', ml: 1.5 }} />}
        </MenuItem>

        <MenuItem selected={streamQuality === '360p'} onClick={() => handleSelectQuality('360p')} sx={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', py: 0.8 }}>
          <Box>
            <Typography variant="body2" sx={{ fontSize: '12px', color: streamQuality === '360p' ? '#EF4444' : '#F8FAFC', fontWeight: streamQuality === '360p' ? 700 : 500 }}>
              📉 360p Data Saver (Extreme Low Data)
            </Typography>
            <Typography variant="caption" sx={{ fontSize: '10px', color: '#94A3B8' }}>
              For 3G/throttled hotspot networks
            </Typography>
          </Box>
          {streamQuality === '360p' && <CheckIcon sx={{ fontSize: 15, color: '#EF4444', ml: 1.5 }} />}
        </MenuItem>

        <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />

        <MenuItem selected={streamQuality === 'direct'} onClick={() => handleSelectQuality('direct')} sx={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', py: 0.8 }}>
          <Box>
            <Typography variant="body2" sx={{ fontSize: '12px', color: streamQuality === 'direct' ? '#A855F7' : '#F8FAFC', fontWeight: streamQuality === 'direct' ? 700 : 500 }}>
              🚀 {directQualityLabel} (Original Source)
            </Typography>
            <Typography variant="caption" sx={{ fontSize: '10px', color: '#94A3B8' }}>
              Original file copy (Requires high-speed connection)
            </Typography>
          </Box>
          {streamQuality === 'direct' && <CheckIcon sx={{ fontSize: 15, color: '#A855F7', ml: 1.5 }} />}
        </MenuItem>
      </Menu>

      {/* Audio Stream Menu */}
      <Menu
        anchorEl={audioMenuAnchor}
        open={Boolean(audioMenuAnchor)}
        onClose={() => setAudioMenuAnchor(null)}
        PaperProps={{
          sx: {
            backgroundColor: '#0B1120',
            border: `1px solid ${themeStyles.accentColor}50`,
            color: '#FFF',
            minWidth: 240,
            borderRadius: 2,
          },
        }}
      >
        <Typography variant="caption" sx={{ px: 2, py: 0.5, color: '#94A3B8', fontWeight: 700, display: 'block' }}>
          SELECT AUDIO STREAM
        </Typography>
        <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />
        {effectiveAudioTracks.length === 0 ? (
          <MenuItem disabled sx={{ fontSize: '12px', py: 0.8 }}>
            <Typography variant="body2" sx={{ fontSize: '12px', color: '#94A3B8' }}>
              Default Audio Stream
            </Typography>
          </MenuItem>
        ) : (
          effectiveAudioTracks.map((track) => {
            const isSelected = track.index === selectedAudioIndex;
            return (
              <MenuItem
                key={track.id}
                selected={isSelected}
                onClick={() => handleSelectAudioTrack(track.index, track.language)}
                sx={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', py: 0.8 }}
              >
                <Typography variant="body2" sx={{ fontSize: '12px', color: isSelected ? themeStyles.accentColor : '#F8FAFC', fontWeight: isSelected ? 700 : 500 }}>
                  {track.label || track.language || `Track ${track.index + 1}`}
                </Typography>
                {isSelected && <CheckIcon sx={{ fontSize: 15, color: themeStyles.accentColor, ml: 1.5 }} />}
              </MenuItem>
            );
          })
        )}

        <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.8 }} />
        <Box sx={{ px: 2, py: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.8 }}>
            <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700, fontSize: '11px' }}>
              AUDIO SYNC / DELAY
            </Typography>
            <Typography variant="caption" sx={{ color: themeStyles.accentColor, fontWeight: 700, fontFamily: 'monospace' }}>
              {audioDelaySec === 0 ? '0 ms (Sync)' : `${audioDelaySec > 0 ? '+' : ''}${Math.round(audioDelaySec * 1000)} ms`}
            </Typography>
          </Box>
          <Stack direction="row" spacing={0.6} sx={{ mb: 1.2 }}>
            {[-0.2, -0.1, 0, 0.1, 0.2].map((val) => (
              <Button
                key={val}
                size="small"
                variant={audioDelaySec === val ? 'contained' : 'outlined'}
                onClick={() => {
                  setAudioDelaySec(val);
                  try { localStorage.setItem('yourcinema_audio_delay', String(val)); } catch {}
                  setPlayerKey((k) => k + 1);
                }}
                sx={{
                  minWidth: 32,
                  py: 0.1,
                  px: 0.6,
                  fontSize: '9.5px',
                  fontWeight: 700,
                  backgroundColor: audioDelaySec === val ? themeStyles.accentColor : 'transparent',
                  borderColor: audioDelaySec === val ? themeStyles.accentColor : 'rgba(255,255,255,0.15)',
                  color: audioDelaySec === val ? '#000' : '#CBD5E1',
                  textTransform: 'none',
                }}
              >
                {val === 0 ? 'Sync' : `${val > 0 ? '+' : ''}${Math.round(val * 1000)}ms`}
              </Button>
            ))}
          </Stack>
          <Slider
            size="small"
            value={audioDelaySec}
            min={-1.0}
            max={1.0}
            step={0.05}
            onChange={(_, v) => {
              const val = v as number;
              setAudioDelaySec(val);
              try { localStorage.setItem('yourcinema_audio_delay', String(val)); } catch {}
            }}
            onChangeCommitted={() => setPlayerKey((k) => k + 1)}
            sx={{
              color: themeStyles.accentColor,
              height: 3,
              '& .MuiSlider-thumb': { width: 10, height: 10 },
            }}
          />
        </Box>
      </Menu>

      {/* Subtitles Menu */}
      <Menu
        anchorEl={subtitleMenuAnchor}
        open={Boolean(subtitleMenuAnchor)}
        onClose={() => setSubtitleMenuAnchor(null)}
        PaperProps={{
          sx: {
            backgroundColor: '#0B1120',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: '#FFF',
            minWidth: 230,
            borderRadius: 2,
            p: 0.5,
          },
        }}
      >
        <Box sx={{ px: 1.5, py: 0.8, backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: 1.5, mb: 0.5 }}>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={defaultSubtitlesEnabled}
                onChange={(e) => handleToggleDefaultSubtitles(e.target.checked)}
                sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: '#10B981' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: '#10B981' } }}
              />
            }
            label={
              <Typography variant="caption" sx={{ color: '#F8FAFC', fontWeight: 700, fontSize: '11px' }}>
                Auto Subtitles On
              </Typography>
            }
            sx={{ m: 0, width: '100%', justifyContent: 'space-between' }}
          />
        </Box>

        <Typography variant="caption" sx={{ px: 1.5, py: 0.5, color: '#94A3B8', fontWeight: 700, display: 'block' }}>
          SUBTITLE TRACKS
        </Typography>
        <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />

        <MenuItem
          selected={selectedSubtitleId === 'off'}
          onClick={() => handleSelectSubtitleTrack('off')}
          sx={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', py: 0.8 }}
        >
          <Typography variant="body2" sx={{ fontSize: '12px', color: selectedSubtitleId === 'off' ? '#F87171' : '#CBD5E1', fontWeight: selectedSubtitleId === 'off' ? 700 : 500 }}>
            Off (Disable Subtitles)
          </Typography>
          {selectedSubtitleId === 'off' && <CheckIcon sx={{ fontSize: 15, color: '#F87171', ml: 1.5 }} />}
        </MenuItem>

        {embeddedSubtitles.length === 0 ? (
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="caption" sx={{ color: '#94A3B8', fontStyle: 'italic', display: 'block' }}>
              No embedded subtitle tracks detected in this video file.
            </Typography>
          </Box>
        ) : (
          embeddedSubtitles.map((sub) => {
            const isSelected =
              selectedSubtitleId === sub.id ||
              (selectedSubtitleId === 'default' && (sub.default || sub.id === embeddedSubtitles[0]?.id));
            return (
              <MenuItem
                key={sub.id}
                selected={isSelected}
                onClick={() => handleSelectSubtitleTrack(sub.id)}
                sx={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', py: 0.8 }}
              >
                <Typography variant="body2" sx={{ fontSize: '12px', color: isSelected ? '#34D399' : '#F8FAFC', fontWeight: isSelected ? 700 : 500 }}>
                  {sub.label || `${sub.language.toUpperCase()} Subtitles`}
                </Typography>
                {isSelected && <CheckIcon sx={{ fontSize: 15, color: '#34D399', ml: 1.5 }} />}
              </MenuItem>
            );
          })
        )}

        {embeddedSubtitles.length > 0 && selectedSubtitleId !== 'off' && (
          <>
            <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 1 }} />
            <Box sx={{ px: 1.5, py: 0.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.8 }}>
                <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700, fontSize: '11px' }}>
                  SUBTITLE SYNC / DELAY
                </Typography>
                <Typography variant="caption" sx={{ color: '#34D399', fontWeight: 700, fontFamily: 'monospace' }}>
                  {subtitleDelaySec === 0 ? '0 ms (Sync)' : `${subtitleDelaySec > 0 ? '+' : ''}${Math.round(subtitleDelaySec * 1000)} ms`}
                </Typography>
              </Box>
              <Stack direction="row" spacing={0.5} sx={{ mb: 1 }}>
                {[-2, -1, -0.5, 0, 0.5, 1, 2].map((val) => (
                  <Button
                    key={val}
                    size="small"
                    variant={subtitleDelaySec === val ? 'contained' : 'outlined'}
                    onClick={() => {
                      setSubtitleDelaySec(val);
                      try { localStorage.setItem('yourcinema_subtitle_delay', String(val)); } catch {}
                    }}
                    sx={{
                      minWidth: 28,
                      py: 0.1,
                      px: 0.5,
                      fontSize: '9px',
                      fontWeight: 700,
                      backgroundColor: subtitleDelaySec === val ? '#10B981' : 'transparent',
                      borderColor: subtitleDelaySec === val ? '#10B981' : 'rgba(255,255,255,0.15)',
                      color: subtitleDelaySec === val ? '#000' : '#CBD5E1',
                      textTransform: 'none',
                    }}
                  >
                    {val === 0 ? 'Sync' : `${val > 0 ? '+' : ''}${val}s`}
                  </Button>
                ))}
              </Stack>
              <Slider
                size="small"
                value={subtitleDelaySec}
                min={-5.0}
                max={5.0}
                step={0.1}
                onChange={(_, v) => {
                  const val = v as number;
                  setSubtitleDelaySec(val);
                  try { localStorage.setItem('yourcinema_subtitle_delay', String(val)); } catch {}
                }}
                sx={{
                  color: '#10B981',
                  height: 3,
                  '& .MuiSlider-thumb': { width: 10, height: 10 },
                }}
              />
            </Box>
          </>
        )}
      </Menu>

      {/* Main Video Viewport */}
      <DialogContent
        sx={{
          p: 0,
          backgroundColor: '#000',
          position: 'relative',
          flex: 1,
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          minHeight: 0,
        }}
      >
        {/* Double-tap ripple animation feedback */}
        {seekFeedback && (
          <Box
            sx={{
              position: 'absolute',
              top: '50%',
              left: seekFeedback.type === 'rewind' ? '25%' : '75%',
              transform: 'translate(-50%, -50%)',
              zIndex: 35,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            <Box
              sx={{
                width: 80,
                height: 80,
                borderRadius: '50%',
                backgroundColor: 'rgba(0,0,0,0.75)',
                border: `2px solid ${themeStyles.accentColor}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: themeStyles.glow,
                animation: 'ping 0.8s cubic-bezier(0, 0, 0.2, 1) infinite',
              }}
            >
              {seekFeedback.type === 'rewind' ? (
                <Replay10Icon sx={{ fontSize: 42, color: themeStyles.accentColor }} />
              ) : (
                <Forward10Icon sx={{ fontSize: 42, color: themeStyles.accentColor }} />
              )}
            </Box>
            <Typography variant="caption" sx={{ color: '#FFF', fontWeight: 800, mt: 1, textShadow: '0 2px 4px #000' }}>
              {seekFeedback.type === 'rewind' ? '-10 SEC' : '+10 SEC'}
            </Typography>
          </Box>
        )}

        {/* Jellyfin / Plex "Stats for Nerds" Playback Diagnostics Overlay */}
        {showStatsForNerds && (
          <Fade in={showStatsForNerds}>
            <Paper
              elevation={24}
              sx={{
                position: 'absolute',
                top: 20,
                left: 20,
                zIndex: 40,
                backgroundColor: 'rgba(5, 7, 13, 0.92)',
                backdropFilter: 'blur(12px)',
                border: `1px solid ${themeStyles.accentColor}50`,
                borderRadius: 3,
                p: 2.5,
                minWidth: 320,
                maxWidth: 420,
                boxShadow: '0 16px 36px rgba(0,0,0,0.8)',
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="subtitle2" sx={{ color: themeStyles.accentColor, fontWeight: 800, letterSpacing: '0.5px' }}>
                  📊 STATS FOR NERDS (PLAYBACK DIAGNOSTICS)
                </Typography>
                <IconButton size="small" onClick={() => setShowStatsForNerds(false)} sx={{ color: '#94A3B8', p: 0.3 }}>
                  <CloseIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Box>
              <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', mb: 1.5 }} />

              <Stack spacing={0.8} sx={{ fontSize: '0.78rem', color: '#E2E8F0', fontFamily: 'monospace' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>Player Engine:</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#F8FAFC' }}>Video Player (Vidstack v1.15)</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>Source Type:</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: themeStyles.accentColor }}>{isDrive ? 'Google Drive Transcode Proxy' : (isYouTube ? 'YouTube Embed API' : 'OTT DeepLink')}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>Stream Quality Preset:</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#34D399' }}>{streamQuality === 'auto' ? 'Auto (Adaptive Low-Latency)' : (streamQuality === 'direct' ? `${directQualityLabel} (Original Source)` : streamQuality)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>Network Buffer Health:</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: isBuffering ? '#F59E0B' : '#34D399' }}>
                    {isBuffering ? 'Buffering (Adapting chunk)' : 'Stable (Continuous streaming)'}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>Active Audio Stream:</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#F8FAFC' }}>{activeAudioLabel} (Index {selectedAudioIndex})</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>Active Subtitle Track:</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: selectedSubtitleId === 'off' ? '#F87171' : '#34D399' }}>{selectedSubtitleId}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>Current Position:</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#F8FAFC' }}>{formatPlaybackTime(currentPlaybackSec)} / {formatPlaybackTime(runtimeSec)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>Playback Rate:</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#F8FAFC' }}>{playbackSpeed}x</Typography>
                </Box>
              </Stack>
            </Paper>
          </Fade>
        )}

        {/* Jellyfin & Plex Keyboard Shortcuts Guide Overlay */}
        {showShortcutsHelp && (
          <Fade in={showShortcutsHelp}>
            <Paper
              elevation={24}
              sx={{
                position: 'absolute',
                top: 20,
                right: 20,
                zIndex: 40,
                backgroundColor: 'rgba(5, 7, 13, 0.94)',
                backdropFilter: 'blur(12px)',
                border: `1px solid ${themeStyles.accentColor}50`,
                borderRadius: 3,
                p: 2.5,
                minWidth: 300,
                maxWidth: 380,
                boxShadow: '0 16px 36px rgba(0,0,0,0.8)',
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="subtitle2" sx={{ color: themeStyles.accentColor, fontWeight: 800 }}>
                  ⌨️ KEYBOARD SHORTCUTS
                </Typography>
                <IconButton size="small" onClick={() => setShowShortcutsHelp(false)} sx={{ color: '#94A3B8', p: 0.3 }}>
                  <CloseIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Box>
              <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', mb: 1.5 }} />

              <Stack spacing={1}>
                {[
                  { key: 'Space / K', desc: 'Play / Pause video' },
                  { key: 'Left / Right Arrow (J / L)', desc: 'Seek -10s / +10s' },
                  { key: 'F', desc: 'Toggle Fullscreen' },
                  { key: 'M', desc: 'Toggle Mute' },
                  { key: 'I', desc: 'Stats for Nerds overlay' },
                  { key: 'Esc', desc: 'Close dialog or overlays' },
                ].map((item) => (
                  <Box key={item.key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Chip label={item.key} size="small" sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'rgba(255,255,255,0.1)', color: '#FFF' }} />
                    <Typography variant="caption" sx={{ color: '#CBD5E1' }}>{item.desc}</Typography>
                  </Box>
                ))}
              </Stack>
            </Paper>
          </Fade>
        )}

        {/* Stream Error Overlay */}
        {streamError && (
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0,0,0,0.92)',
              zIndex: 35,
              p: 3,
            }}
          >
            <ErrorOutlineIcon sx={{ fontSize: 52, color: '#F87171', mb: 2 }} />
            <Typography variant="h6" sx={{ color: '#F8FAFC', mb: 1, fontWeight: 700, textAlign: 'center' }}>
              Stream Interrupted
            </Typography>
            <Typography variant="body2" sx={{ color: '#94A3B8', mb: 3, textAlign: 'center', maxWidth: 440, lineHeight: 1.6 }}>
              {streamError}
            </Typography>
            <Stack direction="row" spacing={2} flexWrap="wrap" justifyContent="center">
              <Button
                variant="contained"
                onClick={() => {
                  setStreamError(null);
                  setIsBuffering(false);
                  streamRecoveryAttemptsRef.current = 0;
                  setPlayerKey((k) => k + 1);
                }}
                sx={{ backgroundColor: themeStyles.accentColor, fontWeight: 700, textTransform: 'none', px: 3 }}
              >
                Retry Playback
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  setStreamError(null);
                  handleSelectQuality('480p');
                }}
                sx={{ borderColor: '#F59E0B', color: '#F59E0B', fontWeight: 700, textTransform: 'none', px: 2.5 }}
              >
                Switch to 480p (Data Saver)
              </Button>
            </Stack>
          </Box>
        )}

        {/* Weak Connection Floating Hint / Quick Quality Switch Pill */}
        {showWeakNetworkHint && isBuffering && (
          <Fade in={showWeakNetworkHint}>
            <Paper
              elevation={16}
              sx={{
                position: 'absolute',
                bottom: 80,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 35,
                backgroundColor: 'rgba(15, 23, 42, 0.94)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(245, 158, 11, 0.6)',
                borderRadius: 4,
                px: 2,
                py: 0.8,
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                boxShadow: '0 8px 30px rgba(0,0,0,0.85)',
              }}
            >
              <CircularProgress size={16} sx={{ color: '#F59E0B' }} />
              <Typography variant="caption" sx={{ color: '#F8FAFC', fontWeight: 600 }}>
                Weak connection detected
              </Typography>
              <Button
                size="small"
                variant="contained"
                onClick={() => {
                  setShowWeakNetworkHint(false);
                  handleSelectQuality('480p');
                }}
                sx={{
                  backgroundColor: '#F59E0B',
                  color: '#000',
                  fontWeight: 800,
                  fontSize: '11px',
                  py: 0.2,
                  px: 1.2,
                  borderRadius: 2,
                  textTransform: 'none',
                  '&:hover': { backgroundColor: '#D97706' },
                }}
              >
                Switch to 480p SD
              </Button>
              <IconButton
                size="small"
                onClick={() => setShowWeakNetworkHint(false)}
                sx={{ color: '#94A3B8', p: 0.2 }}
              >
                <CloseIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Paper>
          </Fade>
        )}

        {/* Jellyfin & Plex Modern OTT Video Player for Google Drive with Subtitles, Audio Tracks & Auto Vertical Adaptor */}
        {isDrive && driveFileId && (
          <Box
            ref={setStageHost}
            sx={{
              width: '100%',
              height: '100%',
              minHeight: 0,
              backgroundColor: '#000',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              '& [data-media-player]': {
                width: '100%',
                height: '100%',
                minHeight: 0,
                backgroundColor: '#000',
                borderRadius: 0,
                '--media-brand': themeStyles.accentColor,
                '--video-brand': themeStyles.accentColor,
                '--video-focus-ring-color': themeStyles.accentColor,
              },
              '& .vds-video-layout': {
                '--video-brand': themeStyles.accentColor,
              },
              '& video': {
                width: '100% !important',
                height: '100% !important',
                aspectRatio: 'auto !important',
                objectFit: viewMode === 'fill' ? 'cover' : 'contain',
                filter: `brightness(${brightness}%)`,
              },
            }}
            onMouseMove={handlePlayerMouseMove}
            onMouseLeave={handlePlayerMouseLeave}
          >
            {/* Stage is sized to the video's aspect ratio so overlays hug the
                picture (instead of sitting in the letterbox on a phone). */}
            <Box
              key={`vidstack-stream-${playerKey}-${activeMovie.user_movie_id}-audio${selectedAudioIndex}-${requiresTranscode ? 'tc' : 'direct'}`}
              sx={{
                position: 'relative',
                width: stageSize ? `${stageSize.width}px` : '100%',
                height: stageSize ? `${stageSize.height}px` : '100%',
                maxWidth: '100%',
                maxHeight: '100%',
                backgroundColor: '#000',
                overflow: 'hidden',
              }}
            >
            {!sessionReady ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 0 }}>
                <CircularProgress sx={{ color: themeStyles.accentColor }} />
              </Box>
            ) : (
              <MediaPlayer
                ref={vidstackPlayerRef}
                title={activeMovie.title}
                src={mediaSrc}
                crossOrigin="anonymous"
                storage={`yourcinema_playback_${activeMovie.user_movie_id}`}
                autoPlay={shouldResumePlaybackRef.current}
                playsInline
                load="eager"
                streamType="on-demand"
              >
                <MediaProvider />
              </MediaPlayer>
            )}

            {/* Tap surface: reveals controls when hidden, then toggles playback. */}
            <Box
              onClick={handleStageTap}
              onPointerDown={handleMobilePointerDown}
              onPointerMove={handleMobilePointerMove}
              onPointerUp={handleMobilePointerUp}
              onPointerCancel={handleMobilePointerCancel}
              sx={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                zIndex: 24,
                cursor: 'pointer',
                touchAction: isMobileOrTablet ? 'none' : 'auto',
              }}
            />

            {/* Mobile brightness / volume gesture feedback */}
            {gestureFeedback && (
              <Box
                sx={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  zIndex: 35,
                  pointerEvents: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 1,
                  minWidth: 148,
                  px: 2.2,
                  py: 1.5,
                  borderRadius: '16px',
                  backgroundColor: 'rgba(10, 12, 18, 0.88)',
                  backdropFilter: 'blur(10px)',
                  border: `1.5px solid ${themeStyles.accentColor}`,
                  color: '#fff',
                  boxShadow: themeStyles.glow,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {gestureFeedback.type === 'brightness' ? (
                    <Brightness6Icon sx={{ fontSize: 22, color: themeStyles.accentColor }} />
                  ) : gestureFeedback.value === 0 ? (
                    <VolumeOffIcon sx={{ fontSize: 22, color: themeStyles.accentColor }} />
                  ) : (
                    <VolumeUpIcon sx={{ fontSize: 22, color: themeStyles.accentColor }} />
                  )}
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {gestureFeedback.type === 'brightness' ? 'Brightness' : 'Volume'}
                  </Typography>
                  <Typography sx={{ fontSize: '0.9rem', fontWeight: 800, color: themeStyles.accentColor }}>
                    {gestureFeedback.value}%
                  </Typography>
                </Box>
                <Box sx={{ width: '100%', height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
                  <Box
                    sx={{
                      width: `${gestureFeedback.type === 'brightness' ? Math.min(100, Math.max(0, ((gestureFeedback.value - 20) / 130) * 100)) : gestureFeedback.value}%`,
                      height: '100%',
                      backgroundColor: themeStyles.accentColor,
                      borderRadius: 3,
                    }}
                  />
                </Box>
              </Box>
            )}

            {/* Mobile center Play/Pause icon pulse feedback */}
            {playPauseFeedback && (
              <Box
                sx={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  zIndex: 35,
                  pointerEvents: 'none',
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  backgroundColor: 'rgba(10, 12, 18, 0.85)',
                  border: `2px solid ${themeStyles.accentColor}`,
                  boxShadow: themeStyles.glow,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {playPauseFeedback === 'pause' ? (
                  <PauseIcon sx={{ fontSize: 36, color: '#fff' }} />
                ) : (
                  <PlayArrowIcon sx={{ fontSize: 36, color: '#fff' }} />
                )}
              </Box>
            )}

            {/* Subtitle overlay — single renderer, anchored inside the video stage */}
            {activeSubtitleCue && (
              <Box
                data-subtitle-overlay="true"
                sx={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: controlsVisible ? { xs: '86px', sm: '92px' } : { xs: '16px', sm: '24px' },
                  display: 'flex',
                  justifyContent: 'center',
                  px: 1.2,
                  zIndex: 32,
                  pointerEvents: 'none',
                  transition: 'bottom 0.25s ease',
                }}
              >
                <Box
                  sx={{
                    textAlign: 'center',
                    maxWidth: '92%',
                    px: { xs: 1.2, sm: 2 },
                    py: { xs: 0.45, sm: 0.75 },
                    backgroundColor: 'rgba(5, 7, 13, 0.82)',
                    backdropFilter: 'blur(8px)',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.85)',
                    color: '#FFFFFF',
                    fontFamily: '"Outfit", "Inter", -apple-system, sans-serif',
                    fontSize: { xs: '0.92rem', sm: 'clamp(1rem, 1.6vw, 1.3rem)' },
                    fontWeight: 700,
                    lineHeight: 1.35,
                    textShadow: '0 2px 4px #000, 0 0 10px rgba(0,0,0,0.95)',
                    whiteSpace: 'pre-line',
                  }}
                >
                  {activeSubtitleCue.text}
                </Box>
              </Box>
            )}

            {/* Custom cinema controls (desktop + mobile). Native Vidstack
                controls are intentionally not used for Drive because the
                transcode stream has no reliable native duration/seekable range. */}
            {progressReady && (
              <Fade in={controlsVisible || !isPlaying}>
                <Box
                  sx={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    pointerEvents: isMobileOrTablet ? 'none' : (controlsInteractive ? 'auto' : 'none'),
                    zIndex: 25,
                  }}
                >
                  {/* Clickable center area to toggle play/pause (desktop); on mobile, tap surface handles zones */}
                  <Box
                    sx={{
                      flex: 1,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: isMobileOrTablet ? 'none' : (controlsInteractive ? 'auto' : 'none'),
                    }}
                    onClick={isMobileOrTablet ? undefined : handleTogglePlay}
                  >
                    {!isPlaying && !isBuffering && (
                      <Box
                        sx={{
                          width: 72,
                          height: 72,
                          borderRadius: '50%',
                          backgroundColor: 'rgba(0, 0, 0, 0.75)',
                          border: `2px solid ${themeStyles.accentColor}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: themeStyles.glow,
                          transition: 'transform 0.15s ease',
                          '&:hover': { transform: 'scale(1.1)' },
                        }}
                      >
                        <PlayArrowIcon sx={{ fontSize: 44, color: '#FFF' }} />
                      </Box>
                    )}
                  </Box>

                  {/* Bottom Controls Bar with YouTube-style Scrubber & Buffer Bar */}
                  <Box
                    sx={{
                      background: 'linear-gradient(to top, rgba(0, 0, 0, 0.98) 0%, rgba(0, 0, 0, 0.8) 70%, transparent 100%)',
                      px: { xs: 1.5, sm: 2.5 },
                      pt: 1.5,
                      pb: { xs: 1.5, sm: 2 },
                      pointerEvents: controlsInteractive ? 'auto' : 'none',
                    }}
                  >
                    {/* YouTube-style Full-width Scrubber Bar with Buffer & Hover Preview */}
                    <Box
                      ref={scrubberContainerRef}
                      className="cinema-timeline-container"
                      onPointerDown={handleTimelinePointerDown}
                      onPointerMove={handleTimelineHoverMove}
                      onMouseLeave={() => setIsHoveringTimeline(false)}
                    >
                      <Box className="cinema-timeline-track">
                        {/* YouTube-style light buffer bar */}
                        <Box
                          className="cinema-timeline-buffer"
                          sx={{
                            width: `${Math.min(100, Math.max(0, (bufferedSec / runtimeSec) * 100))}%`,
                          }}
                        />
                        {/* Played progress bar */}
                        <Box
                          className="cinema-timeline-played"
                          sx={{
                            width: `${Math.min(100, Math.max(0, (currentPlaybackSec / runtimeSec) * 100))}%`,
                            backgroundColor: themeStyles.accentColor,
                            boxShadow: themeStyles.glow,
                          }}
                        />
                        {/* Scrubber thumb */}
                        <Box
                          className="cinema-timeline-thumb"
                          sx={{
                            left: `${Math.min(100, Math.max(0, (currentPlaybackSec / runtimeSec) * 100))}%`,
                            backgroundColor: '#FFF',
                            boxShadow: `0 0 10px ${themeStyles.accentColor}`,
                          }}
                        />
                      </Box>

                      {/* Hover timestamp tooltip */}
                      {isHoveringTimeline && hoverTimeSec !== null && (
                        <Box
                          className="cinema-time-tooltip"
                          sx={{ left: `${hoverPercent}%` }}
                        >
                          {formatPlaybackTime(hoverTimeSec)}
                        </Box>
                      )}
                    </Box>

                    {/* Controls Row - NoWrap with sleek responsive sizing */}
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'nowrap', gap: { xs: 0.8, sm: 1.2 }, mt: 0.8, overflowX: 'auto', '&::-webkit-scrollbar': { display: 'none' } }}>
                      {/* Left controls: Play, 10s Rewind/Forward, Volume, Time */}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 }, flexShrink: 0 }}>
                        <Tooltip title={isPlaying ? 'Pause (Space / K)' : 'Play (Space / K)'}>
                          <IconButton
                            onClick={handleTogglePlay}
                            sx={{ color: '#FFF', p: { xs: 0.4, sm: 0.6 }, '&:hover': { color: themeStyles.accentColor } }}
                          >
                            {isPlaying ? <PauseIcon sx={{ fontSize: { xs: 24, sm: 26 } }} /> : <PlayArrowIcon sx={{ fontSize: { xs: 24, sm: 26 } }} />}
                          </IconButton>
                        </Tooltip>

                        <Tooltip title="Rewind 10s (J / Left Arrow)">
                          <IconButton
                            onClick={() => handleSkipSeconds(-10)}
                            sx={{ color: '#CBD5E1', p: { xs: 0.4, sm: 0.6 }, '&:hover': { color: themeStyles.accentColor } }}
                          >
                            <Replay10Icon sx={{ fontSize: { xs: 20, sm: 22 } }} />
                          </IconButton>
                        </Tooltip>

                        <Tooltip title="Forward 10s (L / Right Arrow)">
                          <IconButton
                            onClick={() => handleSkipSeconds(10)}
                            sx={{ color: '#CBD5E1', p: { xs: 0.4, sm: 0.6 }, '&:hover': { color: themeStyles.accentColor } }}
                          >
                            <Forward10Icon sx={{ fontSize: { xs: 20, sm: 22 } }} />
                          </IconButton>
                        </Tooltip>

                        {/* Volume Control */}
                        <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 0.5, ml: 0.3 }}>
                          <Tooltip title={isMuted ? 'Unmute (M)' : 'Mute (M)'}>
                            <IconButton
                              onClick={handleToggleMute}
                              sx={{ color: '#CBD5E1', p: { xs: 0.4, sm: 0.6 }, '&:hover': { color: themeStyles.accentColor } }}
                            >
                              {isMuted || volume === 0 ? <VolumeOffIcon sx={{ fontSize: 18 }} /> : <VolumeUpIcon sx={{ fontSize: 18 }} />}
                            </IconButton>
                          </Tooltip>
                          <Slider
                            size="small"
                            value={isMuted ? 0 : volume}
                            onChange={handleVolumeChange}
                            min={0}
                            max={100}
                            sx={{
                              width: { xs: 55, sm: 75 },
                              color: themeStyles.accentColor,
                              height: 4,
                              '& .MuiSlider-thumb': {
                                width: 10,
                                height: 10,
                                '&:hover, &.Mui-focusVisible': {
                                  boxShadow: `0 0 0 6px ${themeStyles.accentColor}30`,
                                },
                              },
                            }}
                          />
                        </Box>

                        {/* Time Display */}
                        <Typography
                          variant="caption"
                          sx={{
                            color: '#E2E8F0',
                            fontFamily: 'monospace',
                            fontSize: { xs: '0.72rem', sm: '0.8rem' },
                            fontWeight: 600,
                            ml: 0.5,
                            userSelect: 'none',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {formatPlaybackTime(currentPlaybackSec)}
                          <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}> / {formatPlaybackTime(runtimeSec)}</Box>
                        </Typography>
                      </Box>

                      {/* Right controls: Audio, Subtitles, Quality, Speed, PiP, Fullscreen */}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.4, sm: 0.8 }, flexShrink: 0 }}>
                        {/* Audio Track Selector */}
                        {isDrive && (
                          <Tooltip title={`Audio Stream (${activeAudioLabel})`}>
                            <IconButton
                              size="small"
                              onClick={(e) => setAudioMenuAnchor(e.currentTarget)}
                              sx={{
                                color: '#F8FAFC',
                                backgroundColor: themeStyles.badgeBg,
                                p: { xs: 0.4, sm: 0.6 },
                                '&:hover': { backgroundColor: 'rgba(255,255,255,0.15)' },
                              }}
                            >
                              <AudiotrackIcon sx={{ fontSize: 17, color: themeStyles.accentColor }} />
                            </IconButton>
                          </Tooltip>
                        )}

                        {/* Subtitle Track Selector */}
                        {isDrive && (
                          <Tooltip title={`Subtitles (${selectedSubtitleId === 'off' ? 'Off' : 'On'})`}>
                            <IconButton
                              size="small"
                              onClick={(e) => setSubtitleMenuAnchor(e.currentTarget)}
                              sx={{
                                color: selectedSubtitleId === 'off' ? '#94A3B8' : '#34D399',
                                backgroundColor: selectedSubtitleId === 'off' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(16, 185, 129, 0.15)',
                                p: { xs: 0.4, sm: 0.6 },
                                '&:hover': { backgroundColor: 'rgba(16, 185, 129, 0.25)' },
                              }}
                            >
                              {selectedSubtitleId === 'off' ? (
                                <ClosedCaptionDisabledIcon sx={{ fontSize: 17 }} />
                              ) : (
                                <ClosedCaptionIcon sx={{ fontSize: 17, color: '#10B981' }} />
                              )}
                            </IconButton>
                          </Tooltip>
                        )}

                        {/* Quality Preset */}
                        <Tooltip title={`Stream Quality (${streamQuality})`}>
                          <IconButton
                            size="small"
                            onClick={(e) => setQualityMenuAnchor(e.currentTarget)}
                            sx={{
                              color: '#E2E8F0',
                              backgroundColor: 'rgba(255, 255, 255, 0.05)',
                              p: { xs: 0.4, sm: 0.6 },
                              '&:hover': { color: themeStyles.accentColor, backgroundColor: 'rgba(255,255,255,0.15)' },
                            }}
                          >
                            <SettingsIcon sx={{ fontSize: 17 }} />
                          </IconButton>
                        </Tooltip>

                        {/* Speed */}
                        <Tooltip title={`Speed (${playbackSpeed}x)`}>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={(e) => setSpeedMenuAnchor(e.currentTarget)}
                            sx={{
                              borderColor: 'rgba(255, 255, 255, 0.15)',
                              color: '#E2E8F0',
                              fontSize: '11px',
                              fontWeight: 700,
                              py: 0.1,
                              px: 0.6,
                              minWidth: 34,
                              height: 26,
                              textTransform: 'none',
                              '&:hover': { borderColor: themeStyles.accentColor },
                            }}
                          >
                            {playbackSpeed}x
                          </Button>
                        </Tooltip>

                        {/* PiP */}
                        <Tooltip title="Picture-in-Picture">
                          <IconButton
                            onClick={handleTogglePiP}
                            sx={{ display: { xs: 'none', sm: 'inline-flex' }, color: '#CBD5E1', p: { xs: 0.4, sm: 0.6 }, '&:hover': { color: themeStyles.accentColor } }}
                          >
                            <PictureInPictureAltIcon sx={{ fontSize: 18 }} />
                          </IconButton>
                        </Tooltip>

                        {/* Fullscreen */}
                        <Tooltip title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}>
                          <IconButton
                            onClick={handleToggleFullscreen}
                            sx={{ color: '#CBD5E1', p: { xs: 0.4, sm: 0.6 }, '&:hover': { color: themeStyles.accentColor } }}
                          >
                            {isFullscreen ? <FullscreenExitIcon sx={{ fontSize: 20 }} /> : <FullscreenIcon sx={{ fontSize: 20 }} />}
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </Box>
                  </Box>
                </Box>
              </Fade>
            )}
            </Box>
          </Box>
        )}

        {isDrive && !drivePreviewUrl && (
          <Box sx={{ p: 4, textAlign: 'center', maxWidth: 480 }}>
            <Typography variant="h6" sx={{ color: '#F87171', mb: 1, fontWeight: 700 }}>
              Invalid Google Drive Link
            </Typography>
            <Typography variant="body2" sx={{ color: '#94A3B8' }}>
              The Google Drive file ID or URL provided for this movie could not be parsed. Please check the source configuration.
            </Typography>
          </Box>
        )}

        {/* Case 2: YouTube In-App Player (Trailer / Full Movie) */}
        {isYouTube && ytId && (
          <Box sx={{ width: '100%', height: '100%', minHeight: '560px', backgroundColor: '#000', position: 'relative' }} key={`yt-player-${playerKey}-${ytId}`}>
            <iframe
              id={ytContainerId}
              src={ytEmbedUrl || `https://www.youtube.com/embed/${ytId}?autoplay=1&enablejsapi=1&playsinline=1`}
              title={`${activeMovie.title} YouTube Player`}
              width="100%"
              height="100%"
              style={{ border: 'none', backgroundColor: '#000', width: '100%', height: '100%', minHeight: '560px' }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </Box>
        )}

        {isYouTube && !ytId && (
          <Box sx={{ p: 4, textAlign: 'center', maxWidth: 480 }}>
            <Typography variant="h6" sx={{ color: '#F87171', mb: 1, fontWeight: 700 }}>
              Invalid YouTube Link
            </Typography>
            <Typography variant="body2" sx={{ color: '#94A3B8' }}>
              The YouTube URL provided for this movie could not be parsed.
            </Typography>
          </Box>
        )}

        {/* Case 3: OTT Deep Link Launcher */}
        {isOtt && ottMeta && activeMovie && activeSource && (
          <Box sx={{ p: 6, textAlign: 'center', maxWidth: 520 }}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2, transform: 'scale(1.5)' }}>
              {ottMeta.icon}
            </Box>
            <Typography variant="h5" sx={{ mb: 1.5, fontWeight: 800, color: ottMeta.textColor }}>
              Stream on {ottMeta.name}
            </Typography>
            <Typography variant="body2" sx={{ color: '#94A3B8', mb: 3, lineHeight: 1.6 }}>
              "{activeMovie.title}" is available on {ottMeta.name}. Clicking below opens the official streaming portal.
            </Typography>
            <Stack direction="row" spacing={2} justifyContent="center">
              <Button
                variant="contained"
                size="large"
                startIcon={<OpenInNewIcon />}
                href={activeSource.external_url || ottMeta.getDefaultSearchUrl(activeMovie.title)}
                target="_blank"
                rel="noopener noreferrer"
                sx={{
                  backgroundColor: ottMeta.bgColor,
                  color: ottMeta.textColor,
                  fontWeight: 700,
                  px: 4,
                  py: 1.4,
                  '&:hover': { opacity: 0.9, backgroundColor: ottMeta.bgColor },
                }}
              >
                Launch on {ottMeta.name}
              </Button>
            </Stack>
          </Box>
        )}

        {/* Case 4: No Direct Playback Source Available */}
        {!isDrive && !isYouTube && !isOtt && (
          <Box sx={{ p: 6, textAlign: 'center' }}>
            <Typography variant="h6" sx={{ color: '#E2E8F0', mb: 1 }}>
              No Direct Playback Source Configured
            </Typography>
            <Typography variant="body2" sx={{ color: '#64748B', mb: 3 }}>
              Associate a Google Drive file link, YouTube link, or OTT subscription from the movie details page.
            </Typography>
            {activeMovie.trailer_url && (
              <Button
                variant="outlined"
                color="secondary"
                startIcon={<PlayArrowIcon />}
                onClick={() => openPlayer(activeMovie)}
              >
                Watch Official Trailer
              </Button>
            )}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};
