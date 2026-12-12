/*
  ==============================================================================

    This file contains the basic framework code for a JUCE plugin processor.

  ==============================================================================
*/

#include "PluginProcessor.h"
#include "PluginEditor.h"

//==============================================================================
YellowEchoAudioProcessor::YellowEchoAudioProcessor()
#ifndef JucePlugin_PreferredChannelConfigurations
     : AudioProcessor (BusesProperties()
                     #if ! JucePlugin_IsMidiEffect
                      #if ! JucePlugin_IsSynth
                       .withInput  ("Input",  juce::AudioChannelSet::stereo(), true)
                      #endif
                       .withOutput ("Output", juce::AudioChannelSet::stereo(), true)
                     #endif
                       )
#endif
{
}

YellowEchoAudioProcessor::~YellowEchoAudioProcessor()
{
}

//==============================================================================
const juce::String YellowEchoAudioProcessor::getName() const
{
    return JucePlugin_Name;
}

bool YellowEchoAudioProcessor::acceptsMidi() const
{
   #if JucePlugin_WantsMidiInput
    return true;
   #else
    return false;
   #endif
}

bool YellowEchoAudioProcessor::producesMidi() const
{
   #if JucePlugin_ProducesMidiOutput
    return true;
   #else
    return false;
   #endif
}

bool YellowEchoAudioProcessor::isMidiEffect() const
{
   #if JucePlugin_IsMidiEffect
    return true;
   #else
    return false;
   #endif
}

double YellowEchoAudioProcessor::getTailLengthSeconds() const
{
    return 0.0;
}

int YellowEchoAudioProcessor::getNumPrograms()
{
    return 1;   // NB: some hosts don't cope very well if you tell them there are 0 programs,
                // so this should be at least 1, even if you're not really implementing programs.
}

int YellowEchoAudioProcessor::getCurrentProgram()
{
    return 0;
}

void YellowEchoAudioProcessor::setCurrentProgram (int index)
{
}

const juce::String YellowEchoAudioProcessor::getProgramName (int index)
{
    return {};
}

void YellowEchoAudioProcessor::changeProgramName (int index, const juce::String& newName)
{
}

//==============================================================================
void YellowEchoAudioProcessor::prepareToPlay (double sampleRate, int samplesPerBlock)
{
    // Use this method as the place to do any pre-playback
    // initialisation that you need..

    delaySamplesSmoothed.reset(sampleRate, 0.04);
    feedbackSmoothed.reset(sampleRate, 0.01);
    mixSmoothed.reset(sampleRate, 0.01);
    hpfSmoothed.reset(sampleRate, 0.01);
    lpfSmoothed.reset(sampleRate, 0.01);
    driveSmoothed.reset(sampleRate, 0.01);
    modSmoothed.reset(sampleRate, 0.01);
    pingpongSmoothed.reset(sampleRate, 0.01);
    dryWetSmoothed.reset(sampleRate, 0.01);

    delaySamplesSmoothed.setCurrentAndTargetValue(*time * 0.001f * static_cast<float>(sampleRate));
    feedbackSmoothed.setCurrentAndTargetValue(*feedback * 0.01f);
    mixSmoothed.setCurrentAndTargetValue(*mix * 0.01f);
    hpfSmoothed.setCurrentAndTargetValue(*hpf);
    lpfSmoothed.setCurrentAndTargetValue(*lpf);
    driveSmoothed.setCurrentAndTargetValue(*drive * 0.01f);
    modSmoothed.setCurrentAndTargetValue(*mod * 0.01f);
    pingpongSmoothed.setCurrentAndTargetValue(*pingpong > 0.5f ? 1.0f : 0.0f);
    dryWetSmoothed.setCurrentAndTargetValue(*bypass ? 0.0f : 1.0f);

    juce::dsp::ProcessSpec spec;
    spec.sampleRate = sampleRate;
    spec.maximumBlockSize = static_cast<juce::uint32>(samplesPerBlock);
    spec.numChannels = 2;

    int maxDelaySamples = static_cast<int>(std::ceil(sampleRate * 3.05));
    delayLine.setMaximumDelayInSamples(maxDelaySamples);
    delayLine.prepare(spec);
    delayLine.reset();

    hpfFilter.prepare(spec);
    hpfFilter.setType(juce::dsp::StateVariableTPTFilterType::highpass);
    hpfFilter.reset();

    lpfFilter.prepare(spec);
    lpfFilter.setType(juce::dsp::StateVariableTPTFilterType::lowpass);
    lpfFilter.reset();

    dcBlocker.prepare(spec);
    dcBlocker.setType(juce::dsp::StateVariableTPTFilterType::highpass);
    dcBlocker.setCutoffFrequency(15.0f);
    dcBlocker.reset();

    fbL = 0.0f;
    fbR = 0.0f;
    lfoPhase = 0.0f;
}

void YellowEchoAudioProcessor::releaseResources()
{
    // When playback stops, you can use this as an opportunity to free up any
    // spare memory, etc.
}

#ifndef JucePlugin_PreferredChannelConfigurations
bool YellowEchoAudioProcessor::isBusesLayoutSupported (const BusesLayout& layouts) const
{
  #if JucePlugin_IsMidiEffect
    juce::ignoreUnused (layouts);
    return true;
  #else
    // This is the place where you check if the layout is supported.
    // In this template code we only support mono or stereo.
    // Some plugin hosts, such as certain GarageBand versions, will only
    // load plugins that support stereo bus layouts.
    if (layouts.getMainOutputChannelSet() != juce::AudioChannelSet::mono()
     && layouts.getMainOutputChannelSet() != juce::AudioChannelSet::stereo())
        return false;

    // This checks if the input layout matches the output layout
   #if ! JucePlugin_IsSynth
    if (layouts.getMainOutputChannelSet() != layouts.getMainInputChannelSet())
        return false;
   #endif

    return true;
  #endif
}
#endif

template <typename T>
void YellowEchoAudioProcessor::processBlockImpl(juce::AudioBuffer<T>& buffer, juce::MidiBuffer&) {
    juce::ScopedNoDenormals noDemormals;
    auto totalNumInputChannels = getTotalNumInputChannels();
    auto totalNumOutputChannels = getTotalNumOutputChannels();

    for (auto i = totalNumInputChannels; i < totalNumOutputChannels; ++i)
        buffer.clear(i, 0, buffer.getNumSamples());

    updateParameters();

    auto* leftAudioBuff = buffer.getWritePointer(0);
    auto* rightAudioBuff = totalNumOutputChannels > 1 ? buffer.getWritePointer(1) : nullptr;
    auto buffLength = buffer.getNumSamples();

    const float sampleRate = static_cast<float>(getSampleRate());
    const float lfoInc = juce::MathConstants<float>::twoPi * 0.5f / sampleRate;     // 0.5Hz
    const float maxModSamples = 0.004f * sampleRate;    // 最大 ±4ms
    
    for (int i = 0; i < buffLength; ++i)
    {
        const float bypassFade = dryWetSmoothed.getNextValue();
        const float baseDelay = delaySamplesSmoothed.getNextValue();
        const float fbGain = feedbackSmoothed.getNextValue();
        const float mixVal = mixSmoothed.getNextValue();
        const float hpfFreq = hpfSmoothed.getNextValue();
        const float lpfFreq = lpfSmoothed.getNextValue();
        const float driveVal = driveSmoothed.getNextValue();
        const float modVal = modSmoothed.getNextValue();
        const float ppVal = pingpongSmoothed.getNextValue();

        hpfFilter.setCutoffFrequency(hpfFreq);
        lpfFilter.setCutoffFrequency(lpfFreq);

        const float lfo = std::sin(lfoPhase);
        lfoPhase += lfoInc;
        if (lfoPhase >= juce::MathConstants<float>::twoPi)
            lfoPhase -= juce::MathConstants<float>::twoPi;

        const float currentDelay = juce::jmax(1.0f, baseDelay + (lfo * modVal * maxModSamples));

        const float inL = static_cast<float>(leftAudioBuff[i]);
        const float inR = rightAudioBuff != nullptr ? static_cast<float>(rightAudioBuff[i]) : inL;

        const float monoIn = (inL + inR) * 0.5f;
        const float sendL = juce::jmap(ppVal, inL, monoIn);
        const float sendR = juce::jmap(ppVal, inR, 0.0f);

        delayLine.pushSample(0, sendL + fbL);
        delayLine.pushSample(1, sendR + fbR);

        float wetL = delayLine.popSample(0, currentDelay);
        float wetR = delayLine.popSample(1, currentDelay);

        wetL = dcBlocker.processSample(0, lpfFilter.processSample(0, hpfFilter.processSample(0, wetL)));
        wetR = dcBlocker.processSample(1, lpfFilter.processSample(1, hpfFilter.processSample(1, wetR)));

        const float driveGain = 1.0f + driveVal * 3.0f;
        const float norm = 1.0f / std::tanh(driveGain);
        wetL = std::tanh(wetL * driveGain) * norm;
        wetR = std::tanh(wetR * driveGain) * norm;

        const float nextFbL = juce::jmap(ppVal, wetL, wetR) * fbGain;
        const float nextFbR = juce::jmap(ppVal, wetR, wetL) * fbGain;
        fbL = nextFbL;
        fbR = nextFbR;

        const float mixedL = inL * (1.0f - mixVal) + wetL * mixVal;
        const float mixedR = inR * (1.0f - mixVal) + wetR * mixVal;

        leftAudioBuff[i] = static_cast<T>(inL + (mixedL - inL) * bypassFade);
        if (rightAudioBuff != nullptr)
            rightAudioBuff[i] = static_cast<T>(inR + (mixedR - inR) * bypassFade);
    }
}

template void YellowEchoAudioProcessor::processBlockImpl<float>(juce::AudioBuffer<float>&, juce::MidiBuffer&);
template void YellowEchoAudioProcessor::processBlockImpl<double>(juce::AudioBuffer<double>&, juce::MidiBuffer&);

/*
void YellowEchoAudioProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midiMessages)
{
    juce::ScopedNoDenormals noDenormals;
    auto totalNumInputChannels  = getTotalNumInputChannels();
    auto totalNumOutputChannels = getTotalNumOutputChannels();

    // In case we have more outputs than inputs, this code clears any output
    // channels that didn't contain input data, (because these aren't
    // guaranteed to be empty - they may contain garbage).
    // This is here to avoid people getting screaming feedback
    // when they first compile a plugin, but obviously you don't need to keep
    // this code if your algorithm always overwrites all the output channels.
    for (auto i = totalNumInputChannels; i < totalNumOutputChannels; ++i)
        buffer.clear (i, 0, buffer.getNumSamples());

    // This is the place where you'd normally do the guts of your plugin's
    // audio processing...
    // Make sure to reset the state if your inner loop is processing
    // the samples and the outer loop is handling the channels.
    // Alternatively, you can process the samples with the channels
    // interleaved by keeping the same state.
    for (int channel = 0; channel < totalNumInputChannels; ++channel)
    {
        auto* channelData = buffer.getWritePointer (channel);

        // ..do something to the data...
    }
}
*/

//==============================================================================
bool YellowEchoAudioProcessor::hasEditor() const
{
    return true; // (change this to false if you choose to not supply an editor)
}

juce::AudioProcessorEditor* YellowEchoAudioProcessor::createEditor()
{
    return new YellowEchoAudioProcessorEditor (*this);
}

//==============================================================================
void YellowEchoAudioProcessor::getStateInformation (juce::MemoryBlock& destData)
{
    // You should use this method to store your parameters in the memory block.
    // You could do that either as raw data, or use the XML or ValueTree classes
    // as intermediaries to make it easy to save and load complex data.

    auto state = parameters.copyState();
    std::unique_ptr<juce::XmlElement> xml(state.createXml());
    copyXmlToBinary(*xml, destData);
}

void YellowEchoAudioProcessor::setStateInformation (const void* data, int sizeInBytes)
{
    // You should use this method to restore your parameters from this memory block,
    // whose contents will have been created by the getStateInformation() call.

    std::unique_ptr<juce::XmlElement> xmlState(getXmlFromBinary(data, sizeInBytes));
    if (xmlState.get() != nullptr)
        if (xmlState->hasTagName(parameters.state.getType()))
            parameters.replaceState(juce::ValueTree::fromXml(*xmlState));
}

//==============================================================================
// This creates new instances of the plugin..
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter()
{
    return new YellowEchoAudioProcessor();
}
