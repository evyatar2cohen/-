<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:cab7139922398095f922c0a3e2e898efe4f69e4a17aeb9bd27d836503b138823 -->

# Storm Chaser: Into the Vortex

A browser-based storm-chasing prototype. Drive across a procedurally rendered Oklahoma landscape, follow a moving storm, switch radar layers and document the tornado. The weather, alerts and observations are simulated for gameplay; they are not real forecasts or a scientific model.

## Run locally

Requires Node.js.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. WebGL renders the 3D scene; a Canvas projection is used when WebGL is unavailable.

## Controls

- **W / Up:** accelerate; **S / Down:** brake
- **A / D or Left / Right:** steer
- **C:** switch camera
- **F:** capture an observation within 1.5 miles while travelling under 35 mph
- **P:** pause

Use the radar tabs to switch between simulated reflectivity and velocity.


<!-- /coderabbit-ai-generated:v1 -->