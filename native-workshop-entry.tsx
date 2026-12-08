import React from 'react';
import {Composition,registerRoot} from 'remotion';
import {BridgeShort,BRIDGE_FRAMES} from './upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/rail/Bridge';
registerRoot(()=> <Composition id="NativeRailWorkshop" component={BridgeShort} width={1080} height={1920} durationInFrames={BRIDGE_FRAMES} fps={30}/>);
