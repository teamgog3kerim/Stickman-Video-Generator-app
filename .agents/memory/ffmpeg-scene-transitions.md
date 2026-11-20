---
name: FFmpeg scene transitions
description: Reliable transition timing for SVG-generated, animated scene clips.
---

When stitching SVG-generated scene clips with FFmpeg `xfade`, keep image-sequence inputs finite and append explicit repeated hold frames to outgoing scenes before the crossfade. In the `zoompan` pipeline, place `fps=24` last before `xfade`; a later `setpts` or `settb` can make FFmpeg report an invalid `1/0` frame rate. Avoid one long graph of many full-resolution transitions: xfade only the short boundary frames, then reassemble the surrounding clip sections to bound memory. Relying on `tpad` after the animated clip caused a transition stream to stall before the next scene completed.

**Why:** A multi-scene render exposed invalid frame-rate metadata and memory spikes in a full-length xfade graph; explicit finite tails and local transitions rendered reliably at the requested duration.

**How to apply:** Preserve the explicit hold-segment approach for non-cut transitions, keep the overlap length in sync with the hold-frame count and FPS, make `fps` the last pre-xfade filter, and verify final MP4 duration with `ffprobe`.
