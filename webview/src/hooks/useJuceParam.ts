import { useState, useEffect, useCallback } from 'react';
import * as Juce from '../juce/index.js';

const isJuceEnv = () => typeof (window as unknown as { __JUCE__?: unknown }).__JUCE__ !== 'undefined';

// Slider用フック
export function useJuceSlider(paramId: string, defaultScaled: number, defaultNorm = 0.5) {
    const [normValue, setNormValue] = useState(defaultNorm);
    const [scaledValue, setScaledValue] = useState(defaultScaled);

    useEffect(() => {
        if (!isJuceEnv()) return;
        const state = Juce.getSliderState(paramId);

        const update = () => {
            setNormValue(state.getNormalisedValue());
            setScaledValue(state.getScaledValue());
        };
        update();

        const id = state.valueChangedEvent.addListener(update);
        return () => state.valueChangedEvent.removeListener(id);
    }, [paramId]);

    const setNorm = useCallback((newNorm: number) => {
        const clamped = Math.max(0, Math.min(1, newNorm));
        setNormValue(clamped);
        if (isJuceEnv()) {
            Juce.getSliderState(paramId).setNormalisedValue(clamped);
        }
    }, [paramId]);

    const dragStart = useCallback(() => {
        if (isJuceEnv()) Juce.getSliderState(paramId).sliderDragStarted();
    }, [paramId]);

    const dragEnd = useCallback(() => {
        if (isJuceEnv()) Juce.getSliderState(paramId).sliderDragEnded();
    }, [paramId]);

    const setScaled = useCallback((newScaled: number) => {
        if (isJuceEnv()) {
            const state = Juce.getSliderState(paramId);
            const { start, end, skew } = state.properties;
            const clamped = Math.max(start, Math.min(end, newScaled));
            const proportion = (clamped - start) / (end - start);
            const norm = Math.pow(proportion, skew || 1);
            state.sliderDragStarted();
            state.setNormalisedValue(norm);
            state.sliderDragEnded();
        } else {
            setScaledValue(newScaled);
        }
    }, [paramId]);

  return { normValue, scaledValue, setNorm, setScaled, dragStart, dragEnd };
}

// Toggle用フック
export function useJuceToggle(paramId: string, defaultValue = false) {
    const [value, setValueState] = useState(defaultValue);

    useEffect(() => {
        if (!isJuceEnv()) return;
        const state = Juce.getToggleState(paramId);

        const update = () => setValueState(state.getValue());
        update();

        const id = state.valueChangedEvent.addListener(update);
        return () => state.valueChangedEvent.removeListener(id);
    }, [paramId]);

    const setValue = useCallback((newValue: boolean) => {
        setValueState(newValue);
        if (isJuceEnv()) {
            Juce.getToggleState(paramId).setValue(newValue);
        }
    }, [paramId]);

    const toggle = useCallback(() => {
        setValue(!value);
    }, [value, setValue]);

    return { value, setValue, toggle };
}

// ComboBox用フック
export function useJuceComboBox(paramId: string, defaultIndex = 4, fallbackChoices: string[] = []) {
    const [index, setIndexState] = useState(defaultIndex);
    const [choices, setChoices] = useState<string[]>(fallbackChoices);

    useEffect(() => {
        if (!isJuceEnv()) return;
        const state = Juce.getComboBoxState(paramId);

        const update = () => {
            setIndexState(state.getChoiceIndex());
            if (state.properties?.choices?.length) {
                setChoices(state.properties.choices);
            }
        };
        update();

        const id = state.valueChangedEvent.addListener(update);
        return () => state.valueChangedEvent.removeListener(id);
    }, [paramId]);

    const setIndex = useCallback((newIndex: number) => {
        setIndexState(newIndex);
        if (isJuceEnv()) {
            Juce.getComboBoxState(paramId).setChoiceIndex(newIndex);
        }
    }, [paramId]);

    return { index, choices, setIndex };
}

export function useHostBpm(defaultBpm = 120) {
  const [hostBpm, setHostBpm] = useState(defaultBpm);

  useEffect(() => {
    const juce = (window as unknown as {
      __JUCE__?: {
        backend?: {
          addEventListener: (event: string, cb: (data: number) => void) => unknown;
          removeEventListener: (token: unknown) => void;
        };
      };
    }).__JUCE__;

    if (!juce?.backend) return;

    const token = juce.backend.addEventListener('hostBpm', (bpm: number) => {
      if (typeof bpm === 'number' && bpm > 0) {
        setHostBpm(bpm);
      }
    });

    return () => {
      juce.backend?.removeEventListener(token);
    };
  }, []);

  return hostBpm;
}
