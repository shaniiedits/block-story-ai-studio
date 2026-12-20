# Block Story AI Studio

A phone-friendly, browser-based 3D block-world story production studio built with Three.js.

## Open the studio
After GitHub Pages is enabled with **GitHub Actions** as its build/deployment source, the studio is available at:
`https://shaniiedits.github.io/block-story-ai-studio/`

## Current capabilities
- Connected block-world town with selectable story locations.
- Customizable block characters and multi-character scenes.
- Character actions, dialogue bubbles, camera shots and a multi-shot story timeline.
- Story preview with seven cinematic camera framings.
- Browser-based canvas video recording (MP4 only when the browser encoder supports it; otherwise WebM).
- Local audio-file mixing during video recording.
- Portable story-project JSON export/import, including environment, camera, lighting, character appearance, added cast and timeline.

## Project workflow
1. Choose a town location.
2. Customize the main character and add supporting characters.
3. Set each shot's location, actors, actions, dialogue, camera framing and duration.
4. Add shots to the timeline and preview the complete sequence.
5. Export the story project JSON as a backup.
6. Render the timeline to a video file. Keep the browser tab open until rendering finishes.

## Important limitations
This is a custom Three.js production tool, not the Roblox Studio application. It uses block-style 3D assets and browser-based rendering. Video export depends on the phone/browser's MediaRecorder encoder support; MP4 is not guaranteed, and WebM may need conversion in a video editor for platforms that require MP4. Rendering longer scenes can be demanding on mobile devices.

## Development
The JavaScript module is syntax-checked by the GitHub Actions validation workflow on pushes and pull requests to `main`.
