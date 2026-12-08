import React from 'react';
import {Composition,registerRoot} from 'remotion';
import {BridgeShort} from './upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/Bridge';
registerRoot(()=> <Composition id="NativeRailMine" component={BridgeShort} width={1080} height={1920} durationInFrames={128} fps={30}/>);
