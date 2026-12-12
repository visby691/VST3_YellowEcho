/*
  ==============================================================================

    This file contains the basic framework code for a JUCE plugin processor.

  ==============================================================================
*/

#pragma once

#include <JuceHeader.h>

//==============================================================================
/**
*/
class YellowEchoAudioProcessor  : public juce::AudioProcessor
{
public:
    //==============================================================================
    YellowEchoAudioProcessor();
    ~YellowEchoAudioProcessor() override;

    //==============================================================================
    void prepareToPlay (double sampleRate, int samplesPerBlock) override;
    void releaseResources() override;

   #ifndef JucePlugin_PreferredChannelConfigurations
    bool isBusesLayoutSupported (const BusesLayout& layouts) const override;
   #endif

    template <typename T>
    void processBlockImpl(juce::AudioBuffer<T>& buffer, juce::MidiBuffer& midiMessages);

    void processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midiMessages) override {
        processBlockImpl(buffer, midiMessages);
    };
    void processBlock(juce::AudioBuffer<double>& buffer, juce::MidiBuffer& midiMessages) override {
        processBlockImpl(buffer, midiMessages);
    };

    bool supportsDoublePrecisionProcessing() const override { return true; }

    //==============================================================================
    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override;

    //==============================================================================
    const juce::String getName() const override;

    bool acceptsMidi() const override;
    bool producesMidi() const override;
    bool isMidiEffect() const override;
    double getTailLengthSeconds() const override;

    //==============================================================================
    int getNumPrograms() override;
    int getCurrentProgram() override;
    void setCurrentProgram (int index) override;
    const juce::String getProgramName (int index) override;
    void changeProgramName (int index, const juce::String& newName) override;

    //==============================================================================
    void getStateInformation (juce::MemoryBlock& destData) override;
    void setStateInformation (const void* data, int sizeInBytes) override;

    juce::AudioProcessorValueTreeState parameters{
        *this,
        nullptr,
        juce::Identifier("PARAMETERS"),
        {
            std::make_unique<juce::AudioParameterBool>("sync", "sync", true),
            std::make_unique<juce::AudioParameterFloat>("time", "time", juce::NormalisableRange<float>(10.0f, 3000.0f, 0.1f, 0.4f), 375.0f, juce::AudioParameterFloatAttributes().withLabel("ms")),
            std::make_unique<juce::AudioParameterChoice>("rate", "rate", juce::StringArray { "1/64", "1/32", "1/16", "1/8T", "1/8", "1/8D", "1/4T", "1/4", "1/4D", "1/2", "1/1" }, 5),
            std::make_unique<juce::AudioParameterFloat>("feedback", "feedback", juce::NormalisableRange<float>(0.0f, 120.0f, 0.1f), 40.0f, juce::AudioParameterFloatAttributes().withLabel("%")),
            std::make_unique<juce::AudioParameterFloat>("hpf", "hpf", juce::NormalisableRange<float>(20.0f, 2000.0f, 1.0f, 0.3f), 80.0f, juce::AudioParameterFloatAttributes().withLabel("Hz")),
            std::make_unique<juce::AudioParameterFloat>("lpf", "lpf", juce::NormalisableRange<float>(800.0f, 20000.0f, 1.0f, 0.3f), 6500.0f, juce::AudioParameterFloatAttributes().withLabel("Hz")),
            std::make_unique<juce::AudioParameterFloat>("drive", "drive", juce::NormalisableRange<float>(0.0f, 100.0f, 0.1f), 25.0f, juce::AudioParameterFloatAttributes().withLabel("%")),
            std::make_unique<juce::AudioParameterFloat>("mod", "mod", juce::NormalisableRange<float>(0.0f, 100.0f, 0.1f), 15.0f, juce::AudioParameterFloatAttributes().withLabel("%")),
            std::make_unique<juce::AudioParameterBool>("pingpong", "pingpong", false),
            std::make_unique<juce::AudioParameterBool>("bpm_host", "bpm_host", true),
            std::make_unique<juce::AudioParameterFloat>("bpm_manual", "bpm_manual", juce::NormalisableRange<float>(40.0f, 240.0f, 0.1f), 120.0f, juce::AudioParameterFloatAttributes().withLabel("BPM")),
            std::make_unique<juce::AudioParameterFloat>("mix", "mix", juce::NormalisableRange<float>(0.0f, 100.0f, 0.1f), 30.0f, juce::AudioParameterFloatAttributes().withLabel("%")),
            std::make_unique<juce::AudioParameterBool>("bypass", "bypass", false),
        }};

    juce::AudioProcessorParameter* getBypassParameter() const {
        return parameters.getParameter("bypass");
    }

    double getCurrentBpm() const { return currentBpm.load(); }

private:
    std::atomic<float>* sync = parameters.getRawParameterValue("sync");
    std::atomic<float>* time = parameters.getRawParameterValue("time");
    std::atomic<float>* rate = parameters.getRawParameterValue("rate");
    std::atomic<float>* feedback = parameters.getRawParameterValue("feedback");
    std::atomic<float>* hpf = parameters.getRawParameterValue("hpf");
    std::atomic<float>* lpf = parameters.getRawParameterValue("lpf");
    std::atomic<float>* drive = parameters.getRawParameterValue("drive");
    std::atomic<float>* mod = parameters.getRawParameterValue("mod");
    std::atomic<float>* pingpong = parameters.getRawParameterValue("pingpong");
    std::atomic<float>* bpmHost = parameters.getRawParameterValue("bpm_host");
    std::atomic<float>* bpmManual = parameters.getRawParameterValue("bpm_manual");
    std::atomic<float>* mix = parameters.getRawParameterValue("mix");
    std::atomic<float>* bypass = parameters.getRawParameterValue("bypass");

    std::atomic<double> currentBpm{ 120.0 };

    juce::dsp::DelayLine<float, juce::dsp::DelayLineInterpolationTypes::Lagrange3rd> delayLine;
    juce::dsp::StateVariableTPTFilter<float> hpfFilter;
    juce::dsp::StateVariableTPTFilter<float> lpfFilter;
    juce::dsp::StateVariableTPTFilter<float> dcBlocker;

    float fbL = 0.0f;
    float fbR = 0.0f;
    float lfoPhase = 0.0f;

    juce::SmoothedValue<float, juce::ValueSmoothingTypes::Linear> delaySamplesSmoothed;
    juce::SmoothedValue<float, juce::ValueSmoothingTypes::Linear> feedbackSmoothed;
    juce::SmoothedValue<float, juce::ValueSmoothingTypes::Linear> mixSmoothed;
    juce::SmoothedValue<float, juce::ValueSmoothingTypes::Multiplicative> hpfSmoothed;
    juce::SmoothedValue<float, juce::ValueSmoothingTypes::Multiplicative> lpfSmoothed;
    juce::SmoothedValue<float, juce::ValueSmoothingTypes::Linear> driveSmoothed;
    juce::SmoothedValue<float, juce::ValueSmoothingTypes::Linear> modSmoothed;
    juce::SmoothedValue<float, juce::ValueSmoothingTypes::Linear> pingpongSmoothed;
    juce::SmoothedValue<float, juce::ValueSmoothingTypes::Linear> dryWetSmoothed;

    void updateParameters() {
        if (auto* playHead = getPlayHead()) {
            if (auto pos = playHead->getPosition()) {
                if (auto bpm = pos->getBpm())
                    currentBpm.store(*bpm);
            }
        }

        float targetDelayMs = *time;
        if (*sync > 0.5f) {
            static constexpr float beatMultipliers[] = {
                0.0625f, 0.125f, 0.25f, 1.0f / 3.0f, 0.5f, 0.75f, 2.0f / 3.0f, 1.0f, 1.5f, 2.0f, 4.0f
            };
            int rateIdx = juce::jlimit(0, 10, static_cast<int>(*rate));
            double effectiveBpm = (*bpmHost > 0.5f)
                ? juce::jmax(20.0, currentBpm.load())
                : static_cast<double>(*bpmManual);
            targetDelayMs = static_cast<float>((60000.0 / effectiveBpm) * beatMultipliers[rateIdx]);
        }
        targetDelayMs = juce::jlimit(10.0f, 3000.0f, targetDelayMs);

        delaySamplesSmoothed.setTargetValue(targetDelayMs * 0.001f * static_cast<float>(getSampleRate()));
        feedbackSmoothed.setTargetValue(*feedback * 0.01f);
        mixSmoothed.setTargetValue(*mix * 0.01f);
        hpfSmoothed.setTargetValue(*hpf);
        lpfSmoothed.setTargetValue(*lpf);
        driveSmoothed.setTargetValue(*drive * 0.01f);
        modSmoothed.setTargetValue(*mod * 0.01f);
        pingpongSmoothed.setTargetValue(*pingpong > 0.5f ? 1.0f : 0.0f);
        dryWetSmoothed.setTargetValue(*bypass > 0.5f ? 0.0f : 1.0f);
    }
    //==============================================================================
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (YellowEchoAudioProcessor)
};
