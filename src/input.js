// Keyboard (Arrow keys / WASD) + Gamepad / Joystick input manager

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.touch = { up: false, down: false, left: false, right: false, action: false, leftY: 0, rightX: 0, rightY: 0 };
    this.gamepadConnected = false;
    this.gamepadName = '';

    this._bindTouch();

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

  _bindTouch() {
    document.querySelectorAll('[data-touch]').forEach((btn) => {
      const key = btn.dataset.touch;
      const setState = (val, e) => {
        if (e) e.preventDefault();
        this.touch[key] = val;
        btn.classList.toggle('pressed', val);
      };
      btn.addEventListener('pointerdown', (e) => setState(true, e));
      btn.addEventListener('pointerup', (e) => setState(false, e));
      btn.addEventListener('pointercancel', (e) => setState(false, e));
      btn.addEventListener('pointerleave', (e) => setState(false, e));
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    const leftPad = document.getElementById('touch-stick-left');
    const leftKnob = document.getElementById('touch-knob-left');
    if (leftPad && leftKnob) {
      let activeId = null;
      const maxY = 54;
      const update = (clientY) => {
        const rect = leftPad.getBoundingClientRect();
        const dy = Math.max(-maxY, Math.min(maxY, clientY - (rect.top + rect.height / 2)));
        leftKnob.style.transform = `translate(-50%, calc(-50% + ${dy}px))`;
        this.touch.leftY = dy / maxY;
      };
      const reset = () => {
        activeId = null;
        this.touch.leftY = 0;
        leftKnob.style.transform = 'translate(-50%, -50%)';
        leftPad.classList.remove('active');
      };
      leftPad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        activeId = e.pointerId;
        leftPad.setPointerCapture?.(e.pointerId);
        leftPad.classList.add('active');
        update(e.clientY);
      });
      leftPad.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activeId) return;
        e.preventDefault();
        update(e.clientY);
      });
      leftPad.addEventListener('pointerup', (e) => { if (e.pointerId === activeId) reset(); });
      leftPad.addEventListener('pointercancel', (e) => { if (e.pointerId === activeId) reset(); });
      leftPad.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    const rightPad = document.getElementById('touch-stick-right');
    const rightKnob = document.getElementById('touch-knob-right');
    if (rightPad && rightKnob) {
      let activeId = null;
      const maxR = 40;
      const update = (clientX, clientY) => {
        const rect = rightPad.getBoundingClientRect();
        let dx = clientX - (rect.left + rect.width / 2);
        let dy = clientY - (rect.top + rect.height / 2);
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        rightKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        this.touch.rightX = dx / maxR;
        this.touch.rightY = dy / maxR;
      };
      const reset = () => {
        activeId = null;
        this.touch.rightX = 0;
        this.touch.rightY = 0;
        rightKnob.style.transform = 'translate(-50%, -50%)';
        rightPad.classList.remove('active');
      };
      rightPad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        activeId = e.pointerId;
        rightPad.setPointerCapture?.(e.pointerId);
        rightPad.classList.add('active');
        update(e.clientX, e.clientY);
      });
      rightPad.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activeId) return;
        e.preventDefault();
        update(e.clientX, e.clientY);
      });
      rightPad.addEventListener('pointerup', (e) => { if (e.pointerId === activeId) reset(); });
      rightPad.addEventListener('pointercancel', (e) => { if (e.pointerId === activeId) reset(); });
      rightPad.addEventListener('contextmenu', (e) => e.preventDefault());
    }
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

    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touch.left) x -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touch.right) x += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.keys.has('Space') || this.touch.up || this.touch.action) y -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS') || this.touch.down) y += 1;

    if (Math.abs(this.touch.rightX) > Math.abs(x)) x = this.touch.rightX;
    if (Math.abs(this.touch.leftY) > Math.abs(y)) y = this.touch.leftY;
    if (Math.abs(this.touch.rightY) > Math.abs(y)) y = this.touch.rightY;

    let action = this.keys.has('Space') || this.touch.action;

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
