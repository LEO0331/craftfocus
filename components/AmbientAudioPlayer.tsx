import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@/constants/theme';
import { useAmbientAudio } from '@/hooks/useAmbientAudio';
import { useI18n } from '@/hooks/useI18n';
import { AMBIENT_SOUNDS, LOFI_CREDIT } from '@/lib/ambientAudio';

export function AmbientAudioPlayer() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const audio = useAmbientAudio();
  const [expanded, setExpanded] = useState(false);
  const [linkError, setLinkError] = useState(false);
  const busy = audio.state === 'loading';
  const active = busy || audio.state === 'playing';
  const soundLabel = t(AMBIENT_SOUNDS.find((sound) => sound.id === audio.sound)!.labelKey);
  const status = t(`audio.${audio.state}`);
  const openLink = (url: string) => {
    setLinkError(false);
    void Linking.openURL(url).catch(() => setLinkError(true));
  };

  return (
    <View style={[styles.container, Platform.OS !== 'web' && { paddingTop: insets.top }]} testID="ambient-audio-player">
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('audio.controls')}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => [styles.summary, pressed && styles.pressed]}
          testID="audio-controls"
        >
          <Text style={styles.title}>♫ {t('audio.title')}</Text>
          <Text style={styles.summaryText} numberOfLines={1}>
            {active ? soundLabel : status} {expanded ? '⌃' : '⌄'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(active ? 'audio.pause' : audio.state === 'error' ? 'audio.retry' : 'audio.play')}
          accessibilityState={{ busy }}
          onPress={active ? audio.pause : audio.play}
          style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}
          testID="audio-play-pause"
        >
          <Text style={styles.playText}>
            {t(active ? 'audio.pause' : audio.state === 'error' ? 'audio.retry' : 'audio.play')}
          </Text>
        </Pressable>
      </View>

      {expanded && (
        <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
          <Text style={styles.description}>{t('audio.description')}</Text>
          <View style={styles.soundChoices} accessibilityRole="radiogroup" accessibilityLabel={t('audio.chooseSound')}>
            {AMBIENT_SOUNDS.map((sound) => (
              <Pressable
                key={sound.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: audio.sound === sound.id }}
                onPress={() => audio.selectSound(sound.id)}
                style={({ pressed }) => [
                  styles.soundButton,
                  audio.sound === sound.id && styles.selectedSound,
                  pressed && styles.pressed,
                ]}
                testID={`audio-sound-${sound.id}`}
              >
                <Text style={[styles.soundText, audio.sound === sound.id && styles.selectedText]}>
                  {t(sound.labelKey)}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.volumeRow}>
            <Text style={styles.body}>{t('audio.volume', { volume: Math.round(audio.volume * 100) })}</Text>
            <View style={styles.volumeButtons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('audio.quieter')}
                accessibilityState={{ disabled: audio.volume <= 0 }}
                disabled={audio.volume <= 0}
                onPress={() => audio.setVolume(audio.volume - 0.1)}
                style={[styles.volumeButton, audio.volume <= 0 && styles.disabled]}
              ><Text style={styles.volumeSymbol}>−</Text></Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('audio.louder')}
                accessibilityState={{ disabled: audio.volume >= 1 }}
                disabled={audio.volume >= 1}
                onPress={() => audio.setVolume(audio.volume + 0.1)}
                style={[styles.volumeButton, audio.volume >= 1 && styles.disabled]}
              ><Text style={styles.volumeSymbol}>+</Text></Pressable>
            </View>
          </View>
          <Text accessibilityLiveRegion="polite" style={[styles.body, audio.state === 'error' && styles.error]} testID="audio-status">
            {status}
          </Text>
          <Text style={styles.note}>{t('audio.leavingHint')}</Text>
          <View style={styles.credits}>
            <Text style={styles.title}>{t('audio.credits')}</Text>
            <Text style={styles.note}>{t('audio.noiseCredit')}</Text>
            <Text style={styles.note}>{t('audio.lofiCredit')}</Text>
            <View style={styles.links}>
              <Pressable accessibilityRole="link" onPress={() => openLink(LOFI_CREDIT.sourceUrl)} style={styles.linkButton}>
                <Text style={styles.link}>{t('audio.source')}</Text>
              </Pressable>
              <Pressable accessibilityRole="link" onPress={() => openLink(LOFI_CREDIT.licenseUrl)} style={styles.linkButton}>
                <Text style={styles.link}>{t('audio.license')}</Text>
              </Pressable>
            </View>
            {linkError && <Text accessibilityRole="alert" style={styles.error}>{t('audio.linkError')}</Text>}
          </View>
        </ScrollView>
      )}
      {!expanded && audio.state === 'error' && (
        <Text accessibilityRole="alert" style={styles.collapsedError}>{t('audio.error')}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: theme.colors.card, borderTopWidth: 1, borderColor: theme.colors.border },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 56, width: '100%', maxWidth: 960, alignSelf: 'center' },
  summary: { flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, alignItems: 'center', paddingVertical: 6 },
  title: { color: theme.colors.text, fontSize: 14, fontWeight: '700' },
  summaryText: { color: theme.colors.muted, fontSize: 14, flexShrink: 1 },
  playButton: { backgroundColor: theme.colors.primary, borderRadius: theme.radius.sm, minHeight: 44, minWidth: 72, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center' },
  playText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
  panel: { maxHeight: 330, width: '100%', maxWidth: 960, alignSelf: 'center' },
  panelContent: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  description: { color: theme.colors.text, fontSize: 14, lineHeight: 21 },
  soundChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  soundButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.colors.border },
  selectedSound: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  soundText: { color: theme.colors.text, fontSize: 14, fontWeight: '600' },
  selectedText: { color: '#FFFFFF' },
  volumeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  body: { color: theme.colors.text, fontSize: 14, lineHeight: 21 },
  volumeButtons: { flexDirection: 'row', gap: 8 },
  volumeButton: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.sm },
  volumeSymbol: { fontSize: 22, color: theme.colors.text },
  note: { color: theme.colors.muted, fontSize: 13, lineHeight: 19 },
  credits: { borderTopWidth: 1, borderColor: theme.colors.border, paddingTop: 12, gap: 4 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linkButton: { minHeight: 44, justifyContent: 'center' },
  link: { color: theme.colors.info, fontSize: 14, textDecorationLine: 'underline' },
  error: { color: theme.colors.danger, fontSize: 14 },
  collapsedError: { color: theme.colors.danger, fontSize: 13, paddingHorizontal: 16, paddingBottom: 8 },
});
