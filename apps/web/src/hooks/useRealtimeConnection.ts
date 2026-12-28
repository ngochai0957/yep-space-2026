import { useEffect } from 'react';
import { SOCKET_EVENTS } from '@vacif/contracts';
import type { PresentationSnapshot, RealtimeTelemetryEvent } from '@vacif/types';
import { getRealtimeSocket } from '../services/socket';
import { useSystemStore } from '../stores/useSystemStore';

export function useAdminRealtime(): void {
  const setSocketConnected = useSystemStore((s) => s.setSocketConnected);
  const setRealtimeTelemetry = useSystemStore((s) => s.setRealtimeTelemetry);
  const refreshCommandCenter = useSystemStore((s) => s.refreshCommandCenter);

  useEffect(() => {
    void refreshCommandCenter();
    const socket = getRealtimeSocket();

    const handleConnect = () => {
      setSocketConnected(true);
      socket.emit(SOCKET_EVENTS.CLIENT_JOIN_ADMIN);
      void refreshCommandCenter();
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleTelemetry = (telemetry: RealtimeTelemetryEvent) => {
      setRealtimeTelemetry(telemetry);
    };

    const handleStateUpdated = () => {
      void refreshCommandCenter();
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on(SOCKET_EVENTS.SERVER_TELEMETRY, handleTelemetry);
    socket.on(SOCKET_EVENTS.SERVER_STATE_UPDATED, handleStateUpdated);
    socket.on(SOCKET_EVENTS.SERVER_EMERGENCY_PAUSED, handleStateUpdated);
    socket.on(SOCKET_EVENTS.SERVER_RESUMED, handleStateUpdated);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off(SOCKET_EVENTS.SERVER_TELEMETRY, handleTelemetry);
      socket.off(SOCKET_EVENTS.SERVER_STATE_UPDATED, handleStateUpdated);
      socket.off(SOCKET_EVENTS.SERVER_EMERGENCY_PAUSED, handleStateUpdated);
      socket.off(SOCKET_EVENTS.SERVER_RESUMED, handleStateUpdated);
    };
  }, [refreshCommandCenter, setRealtimeTelemetry, setSocketConnected]);
}

export function usePresentationRealtime(eventCode: string): void {
  const setSocketConnected = useSystemStore((s) => s.setSocketConnected);
  const setPresentationSnapshot = useSystemStore((s) => s.setPresentationSnapshot);
  const refreshPresentation = useSystemStore((s) => s.refreshPresentation);

  useEffect(() => {
    void refreshPresentation(eventCode);
    const socket = getRealtimeSocket();

    const joinStage = () => {
      setSocketConnected(true);
      socket.emit(SOCKET_EVENTS.CLIENT_JOIN_PRESENTATION, { eventCode });
      void refreshPresentation(eventCode);
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleSnapshot = (snapshot: PresentationSnapshot) => {
      setPresentationSnapshot(snapshot);
    };

    const handleEmergencyPaused = (payload: { presentation?: PresentationSnapshot }) => {
      if (payload?.presentation) {
        setPresentationSnapshot(payload.presentation);
      } else {
        void refreshPresentation(eventCode);
      }
    };

    const handleResumed = (payload: { presentation?: PresentationSnapshot }) => {
      if (payload?.presentation) {
        setPresentationSnapshot(payload.presentation);
      } else {
        void refreshPresentation(eventCode);
      }
    };

    socket.on('connect', joinStage);
    socket.on('disconnect', handleDisconnect);
    socket.on(SOCKET_EVENTS.SERVER_STATE_SNAPSHOT, handleSnapshot);
    socket.on(SOCKET_EVENTS.SERVER_STATE_UPDATED, handleSnapshot);
    socket.on(SOCKET_EVENTS.SERVER_EMERGENCY_PAUSED, handleEmergencyPaused);
    socket.on(SOCKET_EVENTS.SERVER_RESUMED, handleResumed);

    if (socket.connected) {
      joinStage();
    }

    return () => {
      socket.off('connect', joinStage);
      socket.off('disconnect', handleDisconnect);
      socket.off(SOCKET_EVENTS.SERVER_STATE_SNAPSHOT, handleSnapshot);
      socket.off(SOCKET_EVENTS.SERVER_STATE_UPDATED, handleSnapshot);
      socket.off(SOCKET_EVENTS.SERVER_EMERGENCY_PAUSED, handleEmergencyPaused);
      socket.off(SOCKET_EVENTS.SERVER_RESUMED, handleResumed);
    };
  }, [eventCode, refreshPresentation, setPresentationSnapshot, setSocketConnected]);
}
