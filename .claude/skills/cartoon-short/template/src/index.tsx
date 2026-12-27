import React from "react";
import { Composition, registerRoot } from "remotion";
import { Atlantic, ATLANTIC_FRAMES } from "./atlantic/Atlantic";

registerRoot(() => <>
  <Composition id="AtlanticLetter" component={Atlantic} durationInFrames={ATLANTIC_FRAMES} fps={30} width={1080} height={1920} />
</>);