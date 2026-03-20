
class MSERecorder {
    constructor() {

        this.storageKey = "fv_recorder_tab";
        

        this.recorderTabId = localStorage.getItem(this.storageKey);
        

        this.channel = null;
        

        this.active = false;
        

        this.$recording = null;
        

        this.init();
    }
    

    init() {

        if (!this.recorderTabId) return;
        
        this.recorderTabId = parseInt(this.recorderTabId);
        

        setTimeout(() => {
            localStorage.removeItem(this.storageKey);
        }, 5000);
        

        const channel = new BroadcastChannel(`channel-${this.recorderTabId}`);
        

        channel.addEventListener("message", (event) => {

            if (event.origin !== location.origin) return;
            

            chrome.runtime.sendMessage({
                cmd: "REC_ON_DATA",
                parameter: {
                    recorderTab: this.recorderTabId,
                    data: event.data
                }
            });
            

            let { $recording } = this;
            if ($recording === null) {
                try {

                    $recording = document.createElement("div");
                    $recording.style.width = "100%";
                    $recording.style.height = "100%";
                    $recording.style.position = "fixed";
                    $recording.style.bottom = 0;
                    $recording.style.right = 0;
                    $recording.style.zIndex = 99999999;
                    $recording.style.pointerEvents = "none"; 
                    

                    const img = new Image();
                    img.width = 150;
                    img.height = 150;
                    img.src = chrome.runtime.getURL("img/recording.svg");
                    img.style.position = "absolute";
                    img.style.right = "10px";
                    img.style.bottom = "10px";
                    
                    $recording.appendChild(img);
                    document.body.appendChild($recording);
                } catch (e) {
                    $recording = false;
                }
                this.active = true;
            }
            this.$recording = $recording;
        });
        
        this.channel = channel;
        

        const script = document.createElement("script");
        script.src = chrome.runtime.getURL("js/hook.js");
        document.documentElement.appendChild(script);
        

        window.addEventListener("beforeunload", this.windowClose);
    }
    

    seedRecorderTabId(tabId) {
        localStorage.setItem(this.storageKey, tabId);
        

        document.querySelectorAll('video[src^="blob:"]').forEach((video) => {
            video.currentTime = 0;
        });
    }
    

    windowClose() {
        try {

            if (self === top) {
                localStorage.removeItem(this.storageKey);
            }

            if (this.channel) {
                channel.close();
            }
        } catch (e) {}
    }
    

    destroy() {
        window.removeEventListener("beforeunload", this.windowClose);
        
        if (this.channel) {
            this.channel.close();
        }
        

        if (this.$recording) {
            this.$recording.remove();
            this.$recording = false;
        }
    }
    

    stop(cmd) {

        if (this.channel) {
            this.channel.postMessage({ cmd: cmd });
        }
        

        setTimeout(() => {
            this.destroy();
        }, 2000);
    }
    

    speedUp(speed) {
        if (!this.active) return;
        

        document.querySelectorAll('video[src^="blob:"]').forEach((video) => {
            if (!isNaN(video.duration)) {
                video.playbackRate = speed;
            }
        });
    }
}

class MSRRecorder {
    constructor() {

        this.video = null;

        this.stream = null;

        this.recorderTabId = null;
        

        this.endDuration = null;
        

        this.mediabunny = null;
        

        this.output = null;
        

        this.onended = false;
        

        this.onerror = false;
        

        this.started = false;
        

        this.outputChunksCount = 0;
        

        this.videoEndListener = () => {
            this.stop();
        };
    }
    

    getAvailableVideo() {
        const videos = document.querySelectorAll("video");
        const availableVideos = [];
        
        for (const video of videos) {

            if (video.muted) continue;
            
            let isRecordable = false;
            

            if (video.srcObject) {

                isRecordable = true;
            } else if (video.src && video.src.startsWith("blob:")) {

                isRecordable = true;
            } else {
                const sources = video.querySelectorAll("source");
                if (sources.length) {
                    isRecordable = Array.from(sources).some(
                        source => source.src?.startsWith("blob:")
                    );
                }
            }
            
            if (isRecordable) {
                availableVideos.push({
                    video: video,
                    live: !isFinite(video.duration) 
                });
            }
        }
        
        return availableVideos;
    }
    

    getRecorderMimeType() {
        if (MediaRecorder.isTypeSupported("video/webm;codecs=vp8")) {
            return "video/webm;codecs=vp8,opus";
        }
        if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) {
            return "video/webm;codecs=vp9,opus";
        }
        return "video/webm";
    }
    

    createStyle() {
        const style = document.createElement("style");
        style.id = "fv-recorder-style";
        style.textContent = `

            .fv-video-recording {
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
                outline: 4px solid red;
                outline-offset: -4px;
                animation: fv-color-cycle 2s linear infinite;
            }
            

            @keyframes fv-color-cycle {
                0% { outline-color: #ff0000; }
                50% { outline-color: #0000ff; }
                100% { outline-color: #ff0000; }
            }
            

            .fv-video-border {
                outline: #FF0000 4px solid !important;
                outline-offset: -4px;
            }
            

            .fv-modal {
                background-color: #ffffff;
                opacity: 0.95;
                position: absolute;
                z-index: 999999999999999;
                padding: 15px;
                border-radius: 12px;
                box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
                backdrop-filter: blur(5px);
                min-width: 300px;
            }
            

            .fv-option-container {
                display: flex;
                justify-content: space-between;
                align-items: center;
                width: 100%;
                margin-bottom: 20px;
                gap: 10px;
            }
            
            .fv-time-wrapper {
                display: flex;
                flex-direction: column;
                align-items: flex-start;
                gap: 4px;
                width: 100%;
                box-sizing: border-box;
            }
            
            .fv-time-label {
                font-size: 14px;
                color: #555;
                white-space: nowrap;
            }
            
            .fv-time-input {
                padding: 8px 12px;
                border: 1px solid #ddd;
                border-radius: 8px;
                font-size: 14px;
                color: #333;
                transition: border-color 0.3s ease, box-shadow 0.3s ease;
                width: 100%;
                box-sizing: border-box;
            }
            
            .fv-time-input:focus {
                outline: none;
                border-color: #007bff;
                box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.2);
            }
            
            .fv-record-btn {
                width: 100%;
                padding: 12px 15px;
                border: none;
                background-color: #007bff;
                color: #fff;
                font-size: 16px;
                font-weight: 600;
                border-radius: 8px;
                cursor: pointer;
                transition: background-color 0.3s ease, transform 0.1s ease;
                box-shadow: 0 4px 10px rgba(0, 123, 255, 0.3);
            }
            
            .fv-record-btn:hover {
                background-color: #0056b3;
            }
            
            .fv-record-btn:active {
                transform: translateY(1px);
            }
        `;
        document.head.append(style);
    }
    

    createModal(videoInfo, callback) {
        const { video, live } = videoInfo;
        

        if (!video.src && !video.srcObject) return;
        

        video.classList.add("fv-video-border");
        

        const rect = video.getBoundingClientRect();
        const top = rect.top + window.scrollY;
        const left = rect.left + window.scrollX;
        

        const modal = document.createElement("div");
        modal.className = "fv-modal";
        modal.style.top = `${10 + top}px`;
        modal.style.left = `${10 + left}px`;
        
        let startInput = null;
        let endInput = null;
        let endChanged = false;
        

        if (!live) {
            const duration = video.duration;
            const durationStr = this.formatSeconds(duration);
            

            const optionContainer = document.createElement("div");
            optionContainer.className = "fv-option-container";
            modal.appendChild(optionContainer);
            

            const startWrapper = document.createElement("div");
            startWrapper.className = "fv-time-wrapper";
            
            const startLabel = document.createElement("label");
            startLabel.innerText = chrome.i18n.getMessage("modal_record_start");
            startLabel.className = "fv-time-label";
            
            startInput = document.createElement("input");
            startInput.type = "time";
            startInput.step = 2;
            startInput.className = "fv-time-input";
            startInput.value = "00:00:00";
            startInput.min = "00:00:00";
            startInput.max = this.formatSeconds(duration);
            
            startWrapper.appendChild(startLabel);
            startWrapper.appendChild(startInput);
            optionContainer.appendChild(startWrapper);
            

            const endWrapper = document.createElement("div");
            endWrapper.className = "fv-time-wrapper";
            
            const endLabel = document.createElement("label");
            endLabel.innerText = chrome.i18n.getMessage("modal_record_end");
            endLabel.className = "fv-time-label";
            
            endInput = document.createElement("input");
            endInput.type = "time";
            endInput.step = 2;
            endInput.className = "fv-time-input fv-time-end-input";
            endInput.value = durationStr;
            endInput.min = "00:00:05";
            endInput.max = durationStr;
            endInput.onchange = () => {
                endChanged = endInput.value !== durationStr;
            };
            
            endWrapper.appendChild(endLabel);
            endWrapper.appendChild(endInput);
            optionContainer.appendChild(endWrapper);
        }
        

        const recordBtn = document.createElement("button");
        recordBtn.className = "fv-record-btn";
        recordBtn.innerText = chrome.i18n.getMessage("modal_record");
        modal.appendChild(recordBtn);
        
        document.body.appendChild(modal);
        

        recordBtn.onclick = () => {
            recordBtn.disabled = true;
            
            let start = null;
            let end = null;
            

            if (startInput && endInput) {
                start = this.stringToTime(startInput.value);
                if (endChanged) {
                    end = this.stringToTime(endInput.value);
                }

                if (end && start >= end) {
                    start = null;
                    end = null;
                }
            }
            
            callback({ video, start, end });
        };
    }
    

    removeModal() {
        const modals = document.querySelectorAll(".fv-modal");
        const buttons = document.querySelectorAll(".fv-record-btn");
        const endInputs = document.querySelectorAll(".fv-time-end-input");
        const borders = document.querySelectorAll(".fv-video-border");
        

        buttons.forEach(btn => { btn.onclick = null; });
        modals.forEach(modal => { modal.remove(); });
        endInputs.forEach(input => { input.onchange = null; });
        borders.forEach(el => { el.classList.remove("fv-video-border"); });
    }
    

    selectVideo(videos, quickStart) {
        return new Promise((resolve) => {

            if (videos.length === 1 && videos[0].live && quickStart) {
                resolve({
                    video: videos[0].video,
                    start: null,
                    end: null
                });
            } else {

                for (const videoInfo of videos) {
                    this.createModal(videoInfo, resolve);
                }
            }
        });
    }
    

    getVideoBitrate(width, height, frameRate, quality = "medium") {
        if (!width || !height || !frameRate) return 0;
        

        let bitrate = 0.07 * (width * height) * frameRate;
        

        const qualityMultiplier = {
            low: 0.7,
            medium: 1,
            high: 1.5
        };
        bitrate *= qualityMultiplier[quality] || 1;
        

        let finalBitrate = Math.max(500000, Math.min(20000000, bitrate));
        

        finalBitrate = 10000 * Math.round(finalBitrate / 10000);
        
        return finalBitrate;
    }
    

    getVideoQuality() {
        const { video } = this;
        if (!video) return null;
        
        const { videoHeight, videoWidth } = video;
        if (!videoHeight || !videoWidth) return null;
        
        return `${videoWidth}x${videoHeight}`;
    }
    

    error(message) {
        if (!this.video || this.onerror) return;
        
        this.onerror = true;
        

        if (this.output) {
            this.output.cancel();
        }
        

        this.video.classList.remove("fv-video-recording");
        

        const fatal = this.outputChunksCount < 1 || this.video.ended;
        

        chrome.runtime.sendMessage({
            cmd: "REC_ERROR",
            parameter: {
                tabId: this.recorderTabId,
                fatal: fatal,
                message: message
            }
        });
    }


    async createRecorder() {
        const { video } = this;
        if (!video) return;
        
        try {

            if (!this.stream) {
                this.stream = video.captureStream();
            }
            

            const {
                Output,                      
                NullTarget,                  
                Mp4OutputFormat,             
                MediaStreamAudioTrackSource, 
                MediaStreamVideoTrackSource, 
                getFirstEncodableVideoCodec, 
                getFirstEncodableAudioCodec, 
                QUALITY_MEDIUM               
            } = this.mediabunny;
            

            const [videoTrack] = this.stream.getVideoTracks();
            const [audioTrack] = this.stream.getAudioTracks();
            

            let ftypData, moovData;
            let lastTimestamp = 0;
            let lastDuration = 0;
            

            const output = new Output({
                target: new NullTarget(),
                format: new Mp4OutputFormat({
                    fastStart: "fragmented",        
                    minimumFragmentDuration: 3,     
                    

                    onFtyp: (data) => {
                        ftypData = data;
                    },
                    

                    onMoov: (data) => {

                        const header = new Uint8Array(ftypData.length + data.length);
                        header.set(ftypData, 0);
                        header.set(data, ftypData.length);
                        

                        const blob = new Blob([header], { type: "application/octet-stream" });
                        const url = URL.createObjectURL(blob);
                        
                        const { onended, recorderTabId } = this;
                        const quality = this.getVideoQuality();
                        
                        chrome.runtime.sendMessage({
                            cmd: "REC_ON_DATA",
                            parameter: {
                                recorderTab: recorderTabId,
                                data: {
                                    url: url,
                                    type: "header",
                                    onended: onended,
                                    quality: quality
                                }
                            }
                        });
                    },
                    
                    onMoof: (data, timestamp, duration) => {
                        lastDuration = duration - lastTimestamp;
                        lastTimestamp = duration;
                        moovData = data;
                    },
                    
                    onMdat: (data) => {

                        const segment = new Uint8Array(moovData.length + data.length);
                        segment.set(moovData, 0);
                        segment.set(data, moovData.length);
                        

                        const blob = new Blob([segment], { type: "application/octet-stream" });
                        const url = URL.createObjectURL(blob);
                        
                        const { onended, recorderTabId } = this;
                        const quality = this.getVideoQuality();
                        
                        chrome.runtime.sendMessage({
                            cmd: "REC_ON_DATA",
                            parameter: {
                                recorderTab: recorderTabId,
                                data: {
                                    url: url,
                                    type: "segment",
                                    onended: onended,
                                    lastMoofTimestamp: lastTimestamp,
                                    lastMoofDuration: lastDuration,
                                    quality: quality
                                }
                            }
                        });
                        
                        this.outputChunksCount++;
                        

                        if (!this.onended && this.endDuration) {
                            const { currentTime } = this.video;
                            if (Math.abs(currentTime - this.endDuration) <= lastDuration || 
                                currentTime >= this.endDuration) {
                                this.stop();
                            }
                        }
                    }
                })
            });
            
            this.output = output;
            

            let audioSource = null;
            let videoSource = null;
            
            if (audioTrack) {
                const audioBitrate = 128000; // 128Kbps
                const audioSettings = audioTrack.getSettings();
                const sampleRate = audioSettings.sampleRate || 48000;
                const numberOfChannels = audioSettings.channelCount || 2;
                

                if (sampleRate > 48000) {
                    console.warn('[MSR] Audio sample rate too high:', sampleRate, 'Hz, skipping audio track');
                } else {
                    const audioCodec = await getFirstEncodableAudioCodec(
                        ["aac", "opus", "mp3", "vorbis"],
                        { bitrate: audioBitrate, sampleRate: sampleRate, numberOfChannels: numberOfChannels }
                    );
                    
                    if (audioCodec) {
                        audioSource = new MediaStreamAudioTrackSource(audioTrack, {
                            codec: audioCodec,
                            bitrate: audioBitrate
                        });
                        

                        audioSource.errorPromise.catch((error) => {
                            this.error(error.message);
                        });
                    }
                }
            }
            

            if (videoTrack) {
                const { width, height, frameRate } = videoTrack.getSettings();
                const videoBitrate = this.getVideoBitrate(width, height, frameRate) || QUALITY_MEDIUM;
                
                const videoConfig = { width, height };
                if (Number.isFinite(videoBitrate)) {
                    videoConfig.bitrate = videoBitrate;
                }
                
                const videoCodec = await getFirstEncodableVideoCodec(
                    ["avc", "vp8", "hevc", "vp9", "av1"],
                    videoConfig
                );
                
                if (videoCodec) {
                    videoSource = new MediaStreamVideoTrackSource(videoTrack, {
                        codec: videoCodec,
                        bitrate: videoBitrate
                    });
                    

                    videoSource.errorPromise.catch((error) => {
                        this.error(error.message);
                    });
                }
            }
            

            if (!videoSource) {
                this.error("No available video tracks found");
                return;
            }
            

            output.addVideoTrack(videoSource);
            if (audioSource) {
                output.addAudioTrack(audioSource);
            }
            output.start();
            
        } catch (error) {
            this.error(error.message);
        }
        

        video.addEventListener("ended", this.videoEndListener);
    }
    

    destroy() {
        const { video } = this;
        if (!video) return;
        

        video.removeEventListener("ended", this.videoEndListener);
        
        this.output = null;
        this.removeModal();
        

        video.classList.remove("fv-video-recording");
        

        const style = document.querySelector("#fv-recorder-style");
        if (style) style.remove();
    }
    

    getVideoStatus(video) {
        if (video.ended) return "ended";
        if (video.paused) return "paused";
        if (video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return "loading";
        return "playing";
    }
    

    async start(tabId, quickStart) {
        this.recorderTabId = tabId;
        

        const videos = this.getAvailableVideo();
        if (!videos.length) return;
        
        this.started = true;
        this.createStyle();
        

        const { video, start, end } = await this.selectVideo(videos, quickStart);
        

        if (!this.mediabunny) {
            const { mediabunny } = await import("./mediabunny.js");
            this.mediabunny = mediabunny;
        }
        

        video.classList.add("fv-video-recording");
        video.classList.remove("fv-video-border");
        

        chrome.runtime.sendMessage({
            cmd: "REMOVE_ALL_FRAME_MODAL",
            parameter: {}
        });
        
        this.video = video;
        

        if (Number.isFinite(start)) {
            const waitForPlaying = () => new Promise((resolve) => {
                const handler = () => {
                    video.removeEventListener("playing", handler);
                    resolve();
                };
                video.addEventListener("playing", handler);
            });
            
            const status = this.getVideoStatus(video);
            
            if (status === "loading") {
                await waitForPlaying();
                if (!video.paused) video.pause();
            } else if (status !== "paused") {
                video.pause();
            }
            
            video.currentTime = start;
            

            setTimeout(() => {
                video.play().catch(() => {});
            }, 1000);
            
            await waitForPlaying();
        }
        

        if (end) {
            this.endDuration = end;
        }
        

        this.createRecorder();
    }
    

    reStart() {
        if (!this.output || !this.video) return;
        
        this.onended = false;
        this.onerror = false;
        this.outputChunksCount = 0;
        
        this.createRecorder();
        this.video.classList.add("fv-video-recording");
    }
    

    stop() {
        if (!this.output || !this.video || this.onended || this.onerror) return;
        
        this.onended = true;
        this.output.finalize();
        this.video.classList.remove("fv-video-recording");
    }
    

    formatSeconds(seconds) {
        seconds = Math.max(0, Math.floor(seconds));
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        
        return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    

    stringToTime(timeStr) {
        const [hours, minutes, seconds] = timeStr.split(":").map(Number);
        return hours * 3600 + minutes * 60 + seconds;
    }
}


class InjectStorage {
    constructor() {

        this.storageKey = "fv_inject";
        

        this.config = localStorage.getItem(this.storageKey);
        
        this.init();
    }
    

    init() {
        if (!this.config) return;
        
        try {
            this.config = JSON.parse(this.config);
            
            if (this.availability()) {
                chrome.runtime.sendMessage({
                    cmd: "INJECT_STORAGE_REGISTER",
                    parameter: {}
                });
            }
        } catch (e) {
            this.config = null;
        }
    }
    

    availability() {
        try {
            const { blob, at, hit } = this.config;
            

            if (!blob) return false;
            

            if (!at) return true;
            
            const now = Math.floor(Date.now() / 1000);
            

            if (hit) {

                if (now - hit > 604800) {
                    delete this.config.at;
                    delete this.config.hit;
                    localStorage.setItem(this.storageKey, JSON.stringify(this.config));
                }
                return true;
            }
            

            return now - at < 1800;
            
        } catch (e) {
            return false;
        }
    }
    

    removeConfigStorage() {
        localStorage.removeItem(this.storageKey);
        this.config = null;
    }
    

    seedConfigStorage() {
        const config = {
            top: top === self,                                    
            blob: !!document.querySelector('video[src^="blob:"]') 
        };
        

        const isSameOriginIframe = (() => {
            if (config.top) return false;
            try {
                return window.location.origin === window.parent.location.origin;
            } catch (e) {
                return false;
            }
        })();
        

        if ((!config.top && !config.blob) || isSameOriginIframe) return;
        
        localStorage.setItem(this.storageKey, JSON.stringify(config));
        this.config = config;
    }
    

    detectBlobVideo(topInject) {
        const blobVideo = document.querySelector('video[src^="blob:"]');
        let response = this.config || blobVideo;
        let reload = false;
        

        if (!this.config && blobVideo && top !== self && topInject) {
            const config = { top: false, blob: true };
            localStorage.setItem(this.storageKey, JSON.stringify(config));
            this.config = config;
            reload = true;
        }
        

        if (this.config && top !== self && !topInject) {
            this.removeConfigStorage();
        }
        
        return { response, reload };
    }
    

    checkTextContent(url, headers, method, requestId) {
        return new Promise((resolve) => {

            if (!this.config?.blob) {
                resolve(false);
                return;
            }
            

            const controller = new AbortController();
            const signal = controller.signal;
            

            const fetchOptions = {
                method: method,
                signal: signal,
                headers: {}
            };
            

            for (const header of headers) {
                fetchOptions.headers[header.name] = header.value;
                

                if (header.name.toLowerCase() === "cookie") {
                    fetchOptions.credentials = "include";
                }
            }
            

            fetchOptions.headers["X-Original-Request-Id"] = requestId;
            

            const timeout = setTimeout(() => {
                controller.abort();
            }, 10000);
            
            let isM3U8 = false;
            
            fetch(url, fetchOptions)
                .then((response) => {
                    clearTimeout(timeout);
                    if (!response.ok) {
                        throw new Error(`HTTP error! status: ${response.status}`);
                    }
                    return response.text();
                })
                .then((text) => {

                    isM3U8 = text.trim().startsWith("#EXTM3U");
                    resolve(isM3U8);
                })
                .catch(() => {
                    resolve(false);
                })
                .finally(() => {

                    const now = Math.floor(Date.now() / 1000);
                    this.config.at = now;
                    if (isM3U8) {
                        this.config.hit = now;
                    }
                    localStorage.setItem(this.storageKey, JSON.stringify(this.config));
                });
        });
    }
}


let msrRecorder = new MSRRecorder();


const mseRecorder = new MSERecorder();


const injectStorage = new InjectStorage();


chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
    const { cmd, parameter } = message;
    

    if (cmd === "REC_START") {
        const { tab, mode, quickStart } = parameter;
        
        if (mode === "msr") {

            if (msrRecorder.started) {
                msrRecorder.destroy();
                msrRecorder = new MSRRecorder();
            }
            msrRecorder.start(tab, quickStart);
            
            if (self === top) sendResponse();
        } else {

            mseRecorder.seedRecorderTabId(tab);
            
            if (self === top) {
                sendResponse();

                setTimeout(() => {
                    window.location.reload();
                }, 500);
            }
        }
        return true;
    }
    

    if (cmd === "REC_STOP") {
        const { mode } = parameter;
        
        if (mode === "msr") {
            msrRecorder.stop();
        } else {
            mseRecorder.stop(cmd);
        }
        
        sendResponse();
        return true;
    }
    

    if (cmd === "REMOVE_ALL_FRAME_MODAL") {
        msrRecorder.removeModal();
        sendResponse();
        return true;
    }
    

    if (cmd === "REC_RESTART") {
        msrRecorder.reStart();
        sendResponse();
        return true;
    }
    

    if (cmd === "REC_SPEED_UP") {
        const { speed } = parameter;
        mseRecorder.speedUp(speed);
        sendResponse();
        return true;
    }
    

    if (cmd === "INJECT_CAPTURE") {
        const { enable } = parameter;
        
        if (enable) {
            injectStorage.seedConfigStorage();
        } else {
            injectStorage.removeConfigStorage();
        }
        
        if (top === self) sendResponse(enable);
        return true;
    }
    

    if (cmd === "DETECT_BLOB_VIDEO") {
        const { topInject } = parameter;
        const { response, reload } = injectStorage.detectBlobVideo(topInject);
        
        if (response) sendResponse(true);
        

        if (reload) {
            setTimeout(() => {
                window.location.reload();
            }, 1500);
        }
        return true;
    }
    

    if (cmd === "DETECT_INJECT_STORAGE") {
        if (self === top) {
            sendResponse(!!injectStorage.config);
        }
        return true;
    }
    
    if (cmd === "CHECK_TEXT_CONTENT") {
        const { url, headers, method, requestId } = parameter;
        
        injectStorage.checkTextContent(url, headers, method, requestId)
            .then((isM3U8) => {
                sendResponse(isM3U8);
            });
        return true;
    }
    

    if (cmd === "CHECK_VIDEO_SRC") {
        const { url } = parameter;
        let found = false;
        
        const videos = document.querySelectorAll("video");
        if (videos.length > 0) {
            const baseUrl = document.URL;
            
            for (const video of videos) {
                let src = video.src;
                

                if (!src) {
                    const source = video.querySelector("source");
                    if (source) src = source.src;
                }
                
                if (src) {

                    if (src.startsWith("blob:")) continue;
                    

                    if (!/^(http:\/\/|https:\/\/)/i.test(src)) {
                        src = new URL(src, baseUrl).href;
                    }
                    

                    if (src === url) {
                        found = true;
                        break;
                    }
                }
            }
        }
        
        if (found) sendResponse(found);
        return true;
    }
});
