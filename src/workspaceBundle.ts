import {validateData,prepareRestore} from './model.ts';
import type {Data} from './model.ts';
import {exportPreferences,validatePreferences} from './devicePreferences.ts';
import {readSnapshotHistory} from './githubSnapshot.ts';
export const BUNDLE_LIMIT=20*1024*1024;
export function makeWorkspaceBundle(data:Data,storage:Pick<Storage,'getItem'>){return {schema:1,kind:'jdd-workspace-bundle',at:new Date().toISOString(),data:validateData(data),preferences:exportPreferences(storage),githubSnapshots:readSnapshotHistory(storage.getItem('jdd-github-snapshots-v1'))}}
export function inspectWorkspaceBundle(input:unknown,current:Data){if(!input||typeof input!=='object'||Array.isArray(input))throw Error('統合バックアップ形式不正');const x=input as Record<string,unknown>;if(x.schema!==1||x.kind!=='jdd-workspace-bundle'||typeof x.at!=='string'||!Number.isFinite(Date.parse(x.at)))throw Error('統合バックアップ形式不正');const data=validateData(x.data),settings=validatePreferences(x.preferences),snapshots=readSnapshotHistory(JSON.stringify(x.githubSnapshots));return {at:x.at,data,preferences:{schema:1,kind:'jdd-device-preferences',settings},githubSnapshots:snapshots,restoreError:(()=>{try{prepareRestore(current,data);return ''}catch(e){return String(e)}})()}}
