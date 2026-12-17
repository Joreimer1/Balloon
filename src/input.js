// Keyboard (Arrow keys / WASD) + Gamepad / Joystick input manager

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.gamepadConnected = false;
    this.gamepadName = '';

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('gamepadconnected', (e) => {
      this.gamepadConnected = true;
      this.gamepadName = e.gamepad.id || 'Joystick';
    });

    window.addEventListener('gamepaddisconnected', () => {
      this._refreshGamepadFlag();
    });
  }

  _refreshGamepadFlag() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const active = Array.from(pads).find((p) => p && p.connected);
    this.gamepadConnected = Boolean(active);
    this.gamepadName = active ? active.id : '';
  }

  // Returns normalized control vector:
  // x: -1 (brake/left) .. +1 (boost/right)
  // y: -1 (ascend/burner) .. +1 (descend/vent)
  getAxes() {
    let x = 0;
    let y = 0;

    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) x -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) x += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.keys.has('Space')) y -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) y += 1;

    let action = this.keys.has('Space');

    if (this.gamepadConnected && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = Array.from(pads).find((p) => p && p.connected);

      if (pad) {
        this.gamepadName = pad.id || 'Joystick';
        const deadzone = 0.16;
        const ax0 = Math.abs(pad.axes[0] || 0) > deadzone ? pad.axes[0] : 0;
        const ax1 = Math.abs(pad.axes[1] || 0) > deadzone ? pad.axes[1] : 0;

        let padX = ax0;
        let padY = ax1;
        if (pad.buttons[14]?.pressed) padX -= 1;
        if (pad.buttons[15]?.pressed) padX += 1;
        if (pad.buttons[12]?.pressed || pad.buttons[0]?.pressed) padY -= 1;
        if (pad.buttons[13]?.pressed || pad.buttons[1]?.pressed) padY += 1;
        if (pad.buttons[2]?.pressed || pad.buttons[3]?.pressed) action = true;

        if (Math.abs(padX) > Math.abs(x)) x = Math.max(-1, Math.min(1, padX));
        if (Math.abs(padY) > Math.abs(y)) y = Math.max(-1, Math.min(1, padY));
      } else {
        this._refreshGamepadFlag();
      }
    }

    return {
      x: Math.max(-1, Math.min(1, x)),
      y: Math.max(-1, Math.min(1, y)),
      burner: y < -0.15,
      vent: y > 0.2,
      action,
    };
  }
}
