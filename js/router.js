

const currentUrl = new URL(location.href);

const targetPath = currentUrl.searchParams.get("path");


document.title = "Loading...";


if (targetPath) {
    try {

        const linkElement = document.getElementById("go");
        linkElement.href = location.origin + targetPath;
        linkElement.click();
    } catch (error) {

        const newLink = document.createElement("a");
        newLink.href = location.origin + targetPath;
        newLink.target = "_self"; 
        document.body.append(newLink);
        newLink.click();
    }
}


