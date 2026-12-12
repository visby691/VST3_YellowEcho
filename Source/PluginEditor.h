/*
  ==============================================================================

    This file contains the basic framework code for a JUCE plugin editor.

  ==============================================================================
*/

#pragma once

#include <JuceHeader.h>
#include "PluginProcessor.h"

struct SinglePageBrowser : juce::WebBrowserComponent {
    using WebBrowserComponent::WebBrowserComponent;

    bool pageAboutToLoad(const juce::String& newURL) override {
        return newURL == juce::String("http://localhost:5173/") || newURL == getResourceProviderRoot();
    }
};

//==============================================================================
/**
*/
class YellowEchoAudioProcessorEditor  : public juce::AudioProcessorEditor, private juce::Timer
{
public:
    YellowEchoAudioProcessorEditor (YellowEchoAudioProcessor&);
    ~YellowEchoAudioProcessorEditor() override;

    //==============================================================================
    void paint (juce::Graphics&) override;
    void resized() override;

    int getControlParameterIndex(juce::Component&) override {
        return controlParameterIndexReceiver.getControlParameterIndex();
    }

private:
    // This reference is provided as a quick way for your editor to
    // access the processor object that created it.
    YellowEchoAudioProcessor& audioProcessor;

    juce::WebControlParameterIndexReceiver controlParameterIndexReceiver;


    juce::WebToggleButtonRelay syncRelay{ "sync" };
    juce::WebSliderRelay timeRelay{ "time" };
    juce::WebComboBoxRelay rateRelay{ "rate" };
    juce::WebSliderRelay feedbackRelay{ "feedback" };
    juce::WebSliderRelay hpfRelay{ "hpf" };
    juce::WebSliderRelay lpfRelay{ "lpf" };
    juce::WebSliderRelay driveRelay{ "drive" };
    juce::WebSliderRelay modRelay{ "mod" };
    juce::WebToggleButtonRelay pingpongRelay{ "pingpong" };
    juce::WebToggleButtonRelay bpmHostRelay{ "bpm_host" };
    juce::WebSliderRelay bpmManualRelay{ "bpm_manual" };
    juce::WebSliderRelay mixRelay{ "mix" };
    juce::WebToggleButtonRelay bypassRelay{ "bypass" };

    SinglePageBrowser webComponent{
        juce::WebBrowserComponent::Options{}
            .withBackend(juce::WebBrowserComponent::Options::Backend::webview2)
            .withWinWebView2Options(
                juce::WebBrowserComponent::Options::WinWebView2{}
                    .withUserDataFolder(juce::File::getSpecialLocation(
                        juce::File::SpecialLocationType::tempDirectory)))
            .withOptionsFrom(syncRelay)
            .withOptionsFrom(timeRelay)
            .withOptionsFrom(rateRelay)
            .withOptionsFrom(feedbackRelay)
            .withOptionsFrom(hpfRelay)
            .withOptionsFrom(lpfRelay)
            .withOptionsFrom(driveRelay)
            .withOptionsFrom(modRelay)
            .withOptionsFrom(pingpongRelay)
            .withOptionsFrom(bpmHostRelay)
            .withOptionsFrom(bpmManualRelay)
            .withOptionsFrom(mixRelay)
            .withOptionsFrom(bypassRelay)
            .withOptionsFrom(controlParameterIndexReceiver)
            .withResourceProvider(
                [this](const auto& url) { return getResource(url); },
                juce::URL{"http://localhost:5173/"}.getOrigin())
    };

    std::optional<juce::WebBrowserComponent::Resource> getResource(const juce::String& url);

    const char* getMimeForExtension(const juce::String& extension);

    juce::WebToggleButtonParameterAttachment syncAttachment{ *audioProcessor.parameters.getParameter("sync"), syncRelay, nullptr };
    juce::WebSliderParameterAttachment timeAttachment{ *audioProcessor.parameters.getParameter("time"), timeRelay, nullptr };
    juce::WebComboBoxParameterAttachment rateAttachment{ *audioProcessor.parameters.getParameter("rate"), rateRelay, nullptr };
    juce::WebSliderParameterAttachment feedbackAttachment{ *audioProcessor.parameters.getParameter("feedback"), feedbackRelay, nullptr };
    juce::WebSliderParameterAttachment hpfAttachment{ *audioProcessor.parameters.getParameter("hpf"), hpfRelay, nullptr };
    juce::WebSliderParameterAttachment lpfAttachment{ *audioProcessor.parameters.getParameter("lpf"), lpfRelay, nullptr };
    juce::WebSliderParameterAttachment driveAttachment{ *audioProcessor.parameters.getParameter("drive"), driveRelay, nullptr };
    juce::WebSliderParameterAttachment modAttachment{ *audioProcessor.parameters.getParameter("mod"), modRelay, nullptr };
    juce::WebToggleButtonParameterAttachment pingpongAttachment{ *audioProcessor.parameters.getParameter("pingpong"), pingpongRelay, nullptr };
    juce::WebToggleButtonParameterAttachment bpmHostAttachment{ *audioProcessor.parameters.getParameter("bpm_host"), bpmHostRelay, nullptr };
    juce::WebSliderParameterAttachment bpmManualAttachment{ *audioProcessor.parameters.getParameter("bpm_manual"), bpmManualRelay, nullptr };
    juce::WebSliderParameterAttachment mixAttachment{ *audioProcessor.parameters.getParameter("mix"), mixRelay, nullptr };
    juce::WebToggleButtonParameterAttachment bypassAttachment{ *audioProcessor.parameters.getParameter("bypass"), bypassRelay, nullptr };

    void timerCallback() override;
    double lastSentBpm = -1.0;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (YellowEchoAudioProcessorEditor)
};
