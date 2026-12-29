import { Vector3 } from 'three';
import { Vector3 as BabylonVector } from '@babylonjs/core/Maths/math.vector';
import Phaser from 'phaser';
import { Howl } from 'howler';
import { createClient } from '@supabase/supabase-js';
import { init } from '@sentry/browser';

// No external requests, credentials, analytics or audio playback.
const checks = [
  new Vector3(3, 4, 0).length() === 5,
  new BabylonVector(3, 4, 0).length() === 5,
  typeof Phaser.Game === 'function',
  typeof Howl === 'function',
  typeof createClient === 'function',
  typeof init === 'function'
];
const status = document.querySelector('#status');
status.textContent = checks.every(Boolean) ? 'PASS' : 'FAIL';
