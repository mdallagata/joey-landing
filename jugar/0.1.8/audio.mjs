// El navegador mezcla buffers completos. El dibujo del tablero no alimenta la salida de audio.
export function openAudio() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return null;

    let context;
    try {
        context = new Audio({ latencyHint: "playback" });
    } catch {
        return null;
    }
    context.resume().catch(() => {});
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
        const result = document.hidden ? context.suspend() : context.resume();
        result.catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);

    return {
        effect(id, samples, channels, rate, level) {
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
            document.removeEventListener("visibilitychange", onVisibility);
            effects.clear();
            context.close().catch(() => {});
        },
    };
}
