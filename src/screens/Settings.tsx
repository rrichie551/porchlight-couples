import React, { useState } from 'react';
import { Linking, Platform, Share, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { useApp } from '../state/AppContext';
import { links } from '../config/links';
import { confirm } from '../platform/confirm';
import { askForNotifications } from '../platform/notify';
import { Button, Chip, Group, IconButton, Row, Screen, T, Toggle, TopBar } from '../ui/kit';
import { colors, fonts, space } from '../ui/theme';

const HOURS = [8, 12, 18, 20, 22];
const hourLabel = (h: number) => (h === 12 ? '12 PM' : h > 12 ? `${h - 12} PM` : `${h} AM`);

export default function Settings() {
  const { back, state, prefs, setPrefs, plus, openPaywall, restore, rename, leave, deleteAccount, navigate } = useApp();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(state?.me.name ?? '');
  const [note, setNote] = useState<string | null>(null);
  if (!state) return null;
  const partner = state.partner?.name;

  return (
    <Screen testID="settings">
      <TopBar left={<IconButton testID="settings-back" name="back" label="Back" onPress={back} />} title="Settings" />

      <Group title="You">
        {editing ? (
          <View style={{ padding: space.lg, gap: space.md }}>
            <TextInput testID="settings-name-input" value={name} onChangeText={setName} maxLength={30} autoFocus
              style={{ fontFamily: fonts.display, fontSize: 22, color: colors.ink, borderBottomWidth: 1, borderBottomColor: colors.ink, paddingVertical: space.sm, outlineStyle: 'none' } as object} />
            <Button testID="settings-name-save" compact title="Save" disabled={!name.trim()} onPress={async () => { await rename(name); setEditing(false); }} />
          </View>
        ) : (
          <Row testID="settings-name" icon="pair" title={state.me.name} detail="Your name, as your partner sees it" onPress={() => setEditing(true)} />
        )}
      </Group>

      <Group title="Partner">
        {partner ? (
          <Row icon="heart" title={partner} detail="Linked" />
        ) : (
          <Row testID="settings-invite" icon="share" title="Invite your partner" detail="Share your code" onPress={() => navigate({ name: 'invite' })} />
        )}
        {!partner ? <Row testID="settings-join" icon="key" title="Enter a partner’s code" onPress={() => navigate({ name: 'join' })} /> : null}
      </Group>

      <Group title="Daily reminder">
        <Row icon="bell" title="Remind me to answer" detail={prefs.reminder.on ? `Every day at ${hourLabel(prefs.reminder.hour)}` : 'Off'}
          right={<Toggle testID="reminder-toggle" label="Daily reminder" value={prefs.reminder.on} onChange={async (on) => {
            if (on && Platform.OS !== 'web') { const ok = await askForNotifications(); if (!ok) { setNote('Turn on notifications for Porchlight in your phone’s Settings.'); return; } }
            setPrefs({ reminder: { ...prefs.reminder, on }, askedNotifications: true });
          }} />} />
        {prefs.reminder.on ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, padding: space.lg }}>
            {HOURS.map((h) => <Chip key={h} testID={`hour-${h}`} label={hourLabel(h)} selected={prefs.reminder.hour === h} onPress={() => setPrefs({ reminder: { on: true, hour: h } })} />)}
          </View>
        ) : null}
      </Group>
      {note ? <T v="small" style={{ marginTop: space.sm, color: colors.rose }}>{note}</T> : null}

      <Group title="Porchlight Plus">
        {plus ? (
          <Row icon="spark" title="You have Plus" detail={state.plusFromPartner ? `Covered by ${partner}’s plan` : 'Covers you both'} />
        ) : (
          <Row testID="settings-upgrade" icon="spark" title="Get Plus" detail="Every pack and your whole history, for both of you" onPress={() => openPaywall('settings')} />
        )}
        <Row testID="settings-restore" icon="check" title="Restore purchases" onPress={async () => { const ok = await restore(); setNote(ok ? 'Plus is on.' : 'No earlier purchase found.'); }} />
        {plus && Platform.OS !== 'web' ? (
          <Row icon="gear" title="Manage subscription" onPress={() => Linking.openURL(Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions')} />
        ) : null}
      </Group>

      <Group title="Porchlight">
        <Row icon="share" title="Tell a friend" onPress={() => Share.share({ message: `We’ve been using Porchlight: one question a day for couples. ${links.appStore}` }).catch(() => {})} />
        <Row icon="mail" title="Contact us" onPress={() => Linking.openURL(links.support)} />
        <Row icon="lock" title="Privacy" onPress={() => Linking.openURL(links.privacy)} />
        <Row icon="cards" title="Terms" onPress={() => Linking.openURL(links.terms)} />
      </Group>

      <Group title="Your data">
        {partner ? (
          <Row testID="settings-unlink" icon="close" title={`Unlink from ${partner}`} detail="Your answers leave with you" danger onPress={async () => {
            if (await confirm(`Unlink from ${partner}?`, 'You’ll stop sharing questions. Your answers are removed from your shared history.', 'Unlink')) await leave();
          }} />
        ) : null}
        <Row testID="settings-delete" icon="trash" title="Delete my data" detail="Removes your account and answers for good" danger onPress={async () => {
          if (await confirm('Delete everything?', 'Your account and all your answers will be erased. This can’t be undone. Subscriptions are cancelled in your store settings.', 'Delete')) await deleteAccount();
        }} />
      </Group>

      <T v="small" style={{ textAlign: 'center', marginTop: space.xl }}>Porchlight {Constants.expoConfig?.version ?? ''}</T>
    </Screen>
  );
}
