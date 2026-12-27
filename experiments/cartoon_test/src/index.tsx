import React from "react";
import { Composition, registerRoot } from "remotion";
import { Shot, FRAMES } from "./Shot";
import { Short, FRAMES as SHORT_FRAMES } from "./Short";

import { Atlantic, ATLANTIC_FRAMES } from "./atlantic/Atlantic";

registerRoot(() => <>
  <Composition id="AtlanticLetter" component={Atlantic} durationInFrames={ATLANTIC_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="WrongWave" component={Short} durationInFrames={SHORT_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="WrongWaveTest" component={Shot} durationInFrames={FRAMES} fps={30} width={1080} height={1920} />
</>);
