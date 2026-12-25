import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Play, Pause, Volume2 } from 'lucide-react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';

interface AudioPlayerProps {
  audioUrl: string;
  compact?: boolean;
  style?: any;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  audioUrl,
  compact = false,
  style
}) => {
  // The source is loaded on first tap so lists of messages don't fetch every clip up front.
  // The player itself is released automatically when the component unmounts.
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [hasLoaded, setHasLoaded] = useState(false);

  const isPlaying = status.playing;
  const isLoading = hasLoaded && !status.isLoaded;
  const position = (status.currentTime || 0) * 1000;
  const duration = (status.duration || 0) * 1000;

  useEffect(() => {
    if (status.didJustFinish) {
      player.pause();
      player.seekTo(0).catch((error) => console.error('Error rewinding audio:', error));
    }
  }, [status.didJustFinish, player]);

  const togglePlayback = async () => {
    try {
      if (!hasLoaded) {
        player.replace({ uri: audioUrl });
        setHasLoaded(true);
        player.play();
        return;
      }

      if (isPlaying) {
        player.pause();
      } else {
        player.play();
      }
    } catch (error) {
      console.error('Error toggling playback:', error);
    }
  };

  const stopPlayback = async () => {
    try {
      player.pause();
      await player.seekTo(0);
    } catch (error) {
      console.error('Error stopping playback:', error);
    }
  };

  const formatTime = (milliseconds: number) => {
    if (!milliseconds || milliseconds === 0 || !isFinite(milliseconds)) {
      return '0:00';
    }
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const progressPercentage = duration > 0 ? (position / duration) * 100 : 0;

  if (compact) {
    return (
      <View style={[styles.compactContainer, style]}>
        <TouchableOpacity 
          style={styles.compactButton}
          onPress={togglePlayback}
          disabled={isLoading}
        >
          <Volume2 size={16} color="#3b82f6" />
          <Text style={styles.compactText}>
            {isLoading ? 'Loading...' : isPlaying ? 'Playing...' : 'Voice Message'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <TouchableOpacity 
        style={styles.playButton}
        onPress={togglePlayback}
        disabled={isLoading}
      >
        {isPlaying ? (
          <Pause size={24} color="#ffffff" />
        ) : (
          <Play size={24} color="#ffffff" />
        )}
      </TouchableOpacity>
      
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View 
            style={[styles.progressFill, { width: `${progressPercentage}%` }]} 
          />
        </View>
        
        <View style={styles.timeContainer}>
          <Text style={styles.timeText}>{formatTime(position)}</Text>
          <Text style={styles.timeText}>{formatTime(duration)}</Text>
        </View>
      </View>
      
      <View style={styles.controlsContainer}>
        {isPlaying && (
          <TouchableOpacity 
            style={styles.stopButton}
            onPress={stopPlayback}
          >
            <Text style={styles.stopText}>Stop</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    padding: 12,
    gap: 12,
  },
  compactContainer: {
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  compactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#f3f4f6',
    borderRadius: 6,
  },
  compactText: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '500',
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressContainer: {
    flex: 1,
  },
  controlsContainer: {
    width: 60,
    alignItems: 'flex-end',
  },
  progressBar: {
    height: 4,
    backgroundColor: '#e5e7eb',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3b82f6',
  },
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  timeText: {
    fontSize: 12,
    color: '#6b7280',
  },
  stopButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: '#dc2626',
    borderRadius: 4,
    minWidth: 40,
    alignItems: 'center',
  },
  stopText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '500',
  },
});