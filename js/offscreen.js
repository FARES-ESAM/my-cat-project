
chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
    const { cmd, parameter } = message;
    

    
    if (cmd === "OFFSCREEN_FETCH_DATA") {
        let { url, headers, method } = parameter;
        

        let abortController = new AbortController();
        

        let timeout = setTimeout(() => {
            abortController.abort();
            abortController = null;
        }, 20000);
        

        const fetchOptions = {
            signal: abortController.signal,
            method: method,                    
            mode: "cors",                      
            credentials: "include",            
            headers: headers                   
        };
        

        fetch(url, fetchOptions)
            .then((response) => {

                if (response.ok) {
                    return response.blob();
                }

                throw new Error(`Fetch Error-${response.status}`);
            })
            .then(function(blob) {

                if (blob) {
                    sendResponse({
                        ok: true,
                        blobURL: URL.createObjectURL(blob)
                    });
                }
            })
            .catch(function(error) {
                
                if (error.name === "AbortError") {
                    
                    sendResponse({
                        ok: false,
                        statusText: "Request Timeout"
                    });
                } else {
                    
                    sendResponse({
                        ok: false,
                        statusText: error.message || 'Unknown error'
                    });
                }
            })
            .finally(() => {

                clearTimeout(timeout);
                timeout = null;
            });
        
        return true; 
    }
});

