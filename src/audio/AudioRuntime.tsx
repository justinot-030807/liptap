import { useEffect } from 'react';
import * as runtime from './audioEngine';
import { attachAudioRuntime } from './lazyAudio';

export default function AudioRuntime() {
  useEffect(() => attachAudioRuntime(runtime), []);
  return null;
}
