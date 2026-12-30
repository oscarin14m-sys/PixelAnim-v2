import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DeviceMode, loadDeviceMode, saveDeviceMode } from './deviceMode';

interface DeviceModeContextValue {
  deviceMode: DeviceMode;
  isMobileUI: boolean;
  setDeviceMode: (mode: DeviceMode) => void;
}

const DeviceModeContext = createContext<DeviceModeContextValue>({
  deviceMode: 'desktop',
  isMobileUI: false,
  setDeviceMode: () => undefined,
});

export const DeviceModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deviceMode, setDeviceModeState] = useState<DeviceMode>(() => loadDeviceMode());

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-device-mode', deviceMode);
    }
    saveDeviceMode(deviceMode);
  }, [deviceMode]);

  const value = useMemo<DeviceModeContextValue>(
    () => ({
      deviceMode,
      isMobileUI: deviceMode === 'mobile',
      setDeviceMode: (mode: DeviceMode) => setDeviceModeState(mode),
    }),
    [deviceMode]
  );

  return <DeviceModeContext.Provider value={value}>{children}</DeviceModeContext.Provider>;
};

export function useDeviceMode(): DeviceModeContextValue {
  return useContext(DeviceModeContext);
}
