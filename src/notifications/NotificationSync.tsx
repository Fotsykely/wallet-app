import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { toLocalDate } from '@/domain/periods';
import { appContext } from '@/services/appContext';

import { configureNotifications } from './phone';
import { syncNotifications } from './sync';

/** Keeps the phone's notifications in step with the data, and opens what a touch is about. */
export function NotificationSync() {
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    configureNotifications();
    const run = () => void syncNotifications(appContext, toLocalDate(Date.now()));
    run();

    let pending: ReturnType<typeof setTimeout> | undefined;
    const database = addDatabaseChangeListener(() => {
      pending ??= setTimeout(() => {
        pending = undefined;
        run();
      }, 0);
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => {
      clearTimeout(pending);
      database.remove();
      appState.remove();
    };
  }, []);

  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url === 'string') router.push(url as Href);
  }, [response]);

  return null;
}
