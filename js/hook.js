
(function() {

    let stopped = false;
    

    let recorderTabId = localStorage.getItem("fv_recorder_tab");
    

    if (!recorderTabId) return;
    
    recorderTabId = parseInt(recorderTabId);
    

    const channel = new BroadcastChannel(`channel-${recorderTabId}`);
    

    function randomId(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
    

    channel.addEventListener("message", (event) => {
        if (event.data.cmd === "REC_STOP") {
            stopped = true;
        }
    });
    

    const OriginalMediaSource = window.MediaSource;
    

    window.MediaSource = new Proxy(OriginalMediaSource, {

        construct(target, args) {

            const mediaSourceId = randomId(1000, 200000000);
            

            const mediaSource = new target(...args);
            

            let isLive = false;
            

            mediaSource.addEventListener("sourceended", () => {

                if (stopped) return;
                

                setTimeout(() => {
                    channel.postMessage({
                        url: null,
                        mid: mediaSourceId,
                        live: isLive
                    });
                }, 5000);
            });
            

            mediaSource.addSourceBuffer = new Proxy(mediaSource.addSourceBuffer, {

                apply(target, thisArg, args) {

                    const sourceBufferId = randomId(1000, 200000000);
                    

                    const mimeType = args[0];
                    

                    const sourceBuffer = target.apply(thisArg, args);
                    

                    sourceBuffer.appendBuffer = new Proxy(sourceBuffer.appendBuffer, {

                        apply(target, thisArg, args) {

                            if (!stopped && args.length > 0) {
                                const data = args[0];
                                

                                if (data.length > 0 || data.byteLength > 0) {

                                    const blob = new Blob([data]);
                                    

                                    const blobUrl = URL.createObjectURL(blob);
                                    

                                    isLive = mediaSource.duration === Infinity;
                                    

                                    channel.postMessage({
                                        url: blobUrl,           
                                        mime: mimeType,         
                                        mid: mediaSourceId,     
                                        bid: sourceBufferId,    
                                        live: isLive            
                                    });
                                    

                                    setTimeout(function() {
                                        URL.revokeObjectURL(blobUrl);
                                    }, 10000);
                                }
                            }
                            

                            return target.apply(thisArg, args);
                        }
                    });
                    
                    return sourceBuffer;
                }
            });
            
            return mediaSource;
        }
    });
    

    const originalCurrentTimeDescriptor = Object.getOwnPropertyDescriptor(
        HTMLMediaElement.prototype, 
        "currentTime"
    );
    

    let currentTimeSetOnce;
    let hasSetCurrentTime = false;
    let allowCurrentTimeSet = false;
    

    setTimeout(() => {
        allowCurrentTimeSet = true;
    }, 10000);
    

    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {

        get: function() {
            return originalCurrentTimeDescriptor.get.call(this);
        },
        

        set: function(value) {

            if (allowCurrentTimeSet) {
                return originalCurrentTimeDescriptor.set.call(this, value);
            }
            

            if (hasSetCurrentTime) {

                if (currentTimeSetOnce !== null) {
                    value = 0;
                }
            } else {

                value = 0;
                hasSetCurrentTime = true;
                

                currentTimeSetOnce = setTimeout(() => {
                    currentTimeSetOnce = null;
                }, 1000);
            }
            
            return originalCurrentTimeDescriptor.set.call(this, value);
        }
    });
    
})();

