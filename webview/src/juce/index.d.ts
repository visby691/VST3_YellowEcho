export interface SliderState {
    getNormalisedValue(): number;
    getScaledValue(): number;
    setNormalisedValue(newValue: number): void;
    sliderDragStarted(): void;
    sliderDragEnded(): void;
    valueChangedEvent: {
        addListener(callback: () => void): number;
        removeListener(id: number): void;
    };
    properties: {
        start: number;
        end: number;
        skew: number;
        name: string;
        label: string;
    };
}

export interface ToggleState {
    getValue(): boolean;
    setValue(newValue: boolean): void;
    valueChangedEvent: {
        addListener(callback: () => void): number;
        removeListener(id: number): void;
    };
}

export interface ComboBoxState {
    getChoiceIndex(): number;
    setChoiceIndex(index: number): void;
    valueChangedEvent: {
        addListener(callback: () => void): number;
        removeListener(id: number): void;
    };
    properties: {
        choices: string[];
    };
}

export function getSliderState(name: string): SliderState;
export function getToggleState(name: string): ToggleState;
export function getComboBoxState(name: string): ComboBoxState;