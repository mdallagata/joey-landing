// El navegador mezcla buffers completos. El dibujo del tablero no alimenta la salida de audio.
export function openAudio() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return null;

    let context;
    try {
        context = new Audio({ latencyHint: "playback" });
    } catch {
        try {
            context = new Audio();
        } catch {
            return null;
        }
    }
    let closed = false;
    const call = (method) => {
        if (closed || context.state === "closed") return;
        try {
            Promise.resolve(context[method]()).catch(() => {});
        } catch { /* El contexto puede estar interrumpido hasta el próximo gesto. */ }
    };
    const resume = () => {
        if (closed || context.state === "running" || context.state === "closed") return;
        call("resume");
    };
    resume();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 3;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.12;
    limiter.connect(context.destination);
    const effects = new Map();
    let music;

    function buffer(samples, channels, rate) {
        const frames = samples.length / channels;
        const result = context.createBuffer(channels, frames, rate);
        for (let channel = 0; channel < channels; channel++) {
            const output = result.getChannelData(channel);
            for (let frame = 0; frame < frames; frame++) output[frame] = samples[frame * channels + channel];
        }
        return result;
    }

    function stop(current) {
        if (!current) return;
        current.source.stop();
        current.source.disconnect();
        current.gain.disconnect();
    }

    function play(audio, level, loop, onEnd) {
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = audio;
        source.loop = loop;
        gain.gain.value = level;
        source.connect(gain).connect(limiter);
        const current = { source, gain };
        source.addEventListener("ended", () => {
            source.disconnect();
            gain.disconnect();
            onEnd(current);
        }, { once: true });
        source.start();
        return current;
    }

    const onVisibility = () => {
        if (document.hidden) {
            if (context.state === "running") call("suspend");
        } else resume();
    };
    const onResume = () => resume();
    const gestureOptions = { capture: true, passive: true };
    document.addEventListener("visibilitychange", onVisibility);
    globalThis.window?.addEventListener("pageshow", onResume);
    globalThis.window?.addEventListener("focus", onResume);
    for (const type of ["pointerdown", "touchstart", "keydown", "click"]) {
        document.addEventListener(type, onResume, gestureOptions);
    }

    return {
        effect(id, samples, channels, rate, level) {
            // En una pestaña oculta el audio está en pausa: los efectos quedarían juntos para el momento de volver.
            if (document.hidden) return;
            let effect = effects.get(id);
            if (!effect) {
                effect = { audio: buffer(samples, channels, rate) };
                effects.set(id, effect);
            }
            stop(effect.current);
            effect.current = play(effect.audio, level, false, (ended) => {
                if (effect.current === ended) effect.current = null;
            });
        },
        stopEffect(id) {
            const effect = effects.get(id);
            if (!effect) return;
            stop(effect.current);
            effect.current = null;
        },
        startMusic(samples, channels, rate, level, loop) {
            const next = play(buffer(samples, channels, rate), level, loop, (ended) => {
                if (music === ended) music = null;
            });
            stop(music);
            music = next;
        },
        musicPlaying() { return Boolean(music); },
        musicGain(level) {
            if (music) music.gain.gain.setTargetAtTime(level, context.currentTime, 0.015);
        },
        close() {
            if (closed) return;
            closed = true;
            document.removeEventListener("visibilitychange", onVisibility);
            globalThis.window?.removeEventListener("pageshow", onResume);
            globalThis.window?.removeEventListener("focus", onResume);
            for (const type of ["pointerdown", "touchstart", "keydown", "click"]) {
                document.removeEventListener(type, onResume, gestureOptions);
            }
            effects.clear();
            music = null;
            try {
                Promise.resolve(context.close()).catch(() => {});
            } catch { /* Ya estaba cerrado. */ }
        },
    };
}
