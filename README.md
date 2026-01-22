# Starling Murmuration Animation

A visually stunning, high-performance HTML5 canvas animation simulating starling murmuration (flocking behavior). This project features a robust boid algorithm, multiple visual modes, interaction capabilities, and a comprehensive settings panel.

![Murmuration Demo](https://github.com/exzenter/starling-murmuration/blob/main/demo.webp?raw=true)

## Features

### 🎨 Visual Modes
- **Classic Murmuration**: Organic flocking behavior simulating real birds.
- **Predator Mode**: Interactive "hawk" (mouse cursor) that birds flee from in panic waves.
- **Tornado / Vortex**: Birds form a mesmerizing spiral vortex.
- **Pulse / Heartbeat**: Rhythmic expansion and contraction patterns.
- **Abstract / Artistic**: Glowing particles with colorful trails and color cycling.

### ⚙️ Customizable Settings
A floating glassmorphic panel gives you full control:
- **Flocking Physics**: Tweak separation, alignment, cohesion, speed, and force.
- **Visuals**: Switch between rendering modes (detailed triangles vs. simplified dots) and 5 color themes (Dusk, Sunset, Night, Neon, Minimal).
- **Border Behavior**: Configure how birds react to screen edges (Soft Turn, Hard Bounce, Wrap/Teleport) with anti-clumping logic.
- **Interactions**: Set mouse behavior (Attract/Repel) and click shockwave strength.

### 🚀 Performance
- **Spatial Partitioning**: Uses a spatial grid to efficiently look up neighbors, allowing for thousands of birds at high frame rates.
- **Simplified Rendering**: "Dots" mode available for maximum performance with high bird counts.

## Getting Started

1.  Clone the repository:
    ```bash
    git clone https://github.com/exzenter/starling-murmuration.git
    ```
2.  Open `index.html` in any modern web browser.
3.  Enjoy the show!

## Technologies

- **HTML5 Canvas** for rendering.
- **Vanilla JavaScript (ES6+)** for physics and logic.
- **CSS3** for the modern UI.
- No external dependencies.

## License

MIT License. Feel free to use and modify for your own projects.
