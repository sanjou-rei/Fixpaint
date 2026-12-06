# Alight Motion Replica (Session 1 Foundational Slice)

A high-performance, deterministic 2D motion graphics and animation system replicating core Alight Motion architecture and features.

## Architecture

The system is decoupled into pure TypeScript core subsystems and a tactile presentation layer:

- **`src/core/math/`**:
  - `Vec2`: 2D vector algebra (add, sub, scale, normalize, dot, lerp, distance).
  - `Mat3`: $3 \times 3$ affine transformation matrix pipeline ($T(loc) \cdot R(\theta) \cdot S(scale) \cdot T(-pivot)$).
  - `CubicBezierSolver`: Newton-Raphson cubic Bezier solver with X-clamping ($x_1 \le 0.95, x_2 \ge 0.05$), adaptive iterations (8 / 24), bisection fallback, and unrestricted vertical overshoot ($y > 1.0$).
- **`src/core/model/`**:
  - Parametric project definitions, typed layers (`ShapeLayer`, etc.), keyframes, animatable properties, and shape geometries.
  - `defaults.ts`: Standard sample projects and layer factories.
- **`src/core/animation/`**:
  - Property interpolator using Alight Motion's target-keyframe easing model.
  - Standard curve presets (linear, easeIn, easeOut, easeInOut, step, bounce, elastic).
- **`src/core/renderer/`**:
  - `IRenderer`: Unified canvas drawing interface.
  - `Canvas2DRenderer`: HTML5 Canvas 2D rasterizer for vector shapes (rectangles, rounded corners, circles, ellipses, stars, polygons).
  - `CanvasSpy`: Headless verification recorder logging transformation matrices and path commands with zero native C++ dependencies.
- **`src/core/timeline/`**:
  - `PlaybackController`: Frame-accurate transport controller managing playback, scrubbing, boundary clamping, looping, and event dispatch.
- **`src/ui/`**:
  - Tactile dark-theme Alight Motion workspace built with React and Lucide icons.
  - Viewport canvas with live rendering.
  - Multi-track timeline bar with frame scrubber, playhead, timecode, and keyframe markers.
  - Property inspector displaying live coordinates and easing curve previews.

## Environment & Build Requirements

- Node.js >= 20 (Node.js v24.21.0 on Windows 11 tested).
- Zero C++ compiler or native build tool requirements (`node-gyp` is not required).
- Pure JS/TS dependencies.

## Quick Start

```bash
# Install dependencies
npm install

# Run automated tests
npm test

# Build for production
npm run build

# Start local interactive development server
npm run dev
```

## Session 2 Entry Point

The foundational math, affine matrix pipeline, cubic Bezier solver, layer schema, and headless renderer established in Session 1 provide the basis for Session 2:
1. `core/vector`: SVG-style cubic/quadratic vector paths, stroke dashes, and shape booleans.
2. `core/text`: Text layer layout engine, typography styling, and character range animators.
3. `core/parenting`: Hierarchical matrix composition ($M_{world} = M_{parent} \cdot M_{child}$).
4. `ui/curve-editor`: Interactive visual graph editor for Bézier handle manipulation.
