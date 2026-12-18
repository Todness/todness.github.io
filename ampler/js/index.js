// Not Added Feature
function errorNA(text) {
    clearTimeout()
    document.getElementById('errortext').innerHTML = "The " + text + " feature hasn't been made yet."
    document.getElementById('naerror').style.display = 'block';
    setTimeout(function(){
        document.getElementById('naerror').classList.add('zoom-out');
    }, 3000);
    setTimeout(function(){
        document.getElementById('naerror').classList.remove('zoom-out');
        document.getElementById('naerror').style.display = 'none';
        document.getElementById('errortext').innerHTML = "This feature hasn't been made yet."
    }, 3200);
}

function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

let gamelink = "./mc/26.3-wasm"



// Last Played Game Option
if (localStorage.getItem("qiyeLauncher") !== "beacon2") { for (const k of ["basegame", "moddedgame", "header", "startupprofile"]) localStorage.removeItem(k); localStorage.setItem("qiyeLauncher", "beacon2"); }
let selectedGame1 = localStorage.getItem("basegame");
let selectedGame2 = localStorage.getItem("moddedgame");
let selectedHeader = localStorage.getItem("header");

if (!localStorage.getItem("launchnewtab")) {
    localStorage.setItem("customlaunchers", "[]");
    localStorage.setItem("customlaunchersnumber", 0);
    localStorage.setItem("launcherpresets", true);
    localStorage.setItem("launchnewtab", false);
};
let customlaunchersnumber = localStorage.getItem("customlaunchersnumber").padStart(2, "0");
if (customlaunchersnumber > 99) {
    console.log("%cWell.. You found an easter egg. You broke the launcher. Sure I can easily fix it. But this is a rare bug. Report if you found this bug, then I will. -IRV77", "color: red; font-weight: bold; background-color: rgba(0,0,0,0.5); padding: 1vw;");
};




function generateprofile(game) {
    let selectedGame = "";
    let running = false;
    if (!selectedGame1) {
        fetch("./assets/json/base.json").then((response) => response.json()).then((data) => {
            selectedGame1 = JSON.stringify(data[0]); localStorage.setItem("basegame", selectedGame1); if (game === 1) generateprofile(1);
        });
    };
    if (game === 1 && selectedGame1) {selectedGame = JSON.parse(selectedGame1);  running = true;}; 
    if (!selectedGame2) {
        fetch("./assets/json/modded.json").then((response) => response.json()).then((data) => {
            selectedGame2 = JSON.stringify(data[0]); localStorage.setItem("moddedgame", selectedGame2); if (game === 2) generateprofile(2);
        });
    };
    if (game === 2 && selectedGame2) {selectedGame = JSON.parse(selectedGame2);  running = true;}; 
    if (running === true) {
    document.getElementById('gametitle').innerHTML = selectedGame.title;
    if (selectedGame.custom) {document.getElementById('gametitle').innerHTML = selectedGame.title.slice(4)};
    document.getElementById('gameversion').innerHTML = selectedGame.version;
    document.getElementById('gameicon').src = selectedGame.icon;
    gamelink = selectedGame.link;
    }
};

// Generate Game Options
const dropdown = document.getElementById("dropdn");
let margincount = 0;
function generategames(path) {
    margincount = 0;
    if (localStorage.getItem("customlaunchers")) {
        let gamepath;
        if (path === "./assets/json/base.json") {gamepath = "basegame"};
        if (path === "./assets/json/modded.json") {gamepath = "moddedgame"};

        JSON.parse(localStorage.getItem("customlaunchers")).forEach((launcher) => {
            let game = JSON.parse(localStorage.getItem("c" + launcher));
            if (game.custom != gamepath) {return};
            generatelauncheroptions(path, game, "");
        });
    };
    fetch(path).then((response) => response.json()).then((data) => {
        let gamepath;
        if (path === "./assets/json/base.json") {
            if (!localStorage.getItem("basegame")) {localStorage.setItem("basegame", JSON.stringify(data[0]))};
            gamepath = JSON.parse(localStorage.getItem("basegame"));
        };
        if (path === "./assets/json/modded.json") {
            if (!localStorage.getItem("moddedgame")) {localStorage.setItem("moddedgame", JSON.stringify(data[0]))};
            gamepath = JSON.parse(localStorage.getItem("moddedgame"));
        };
        data.reverse()
        data.forEach((game) => {
            generatelauncheroptions(path, game, gamepath);
        });
    });
};

function generatelauncheroptions(path, game, gamepath) {
        if (localStorage.getItem("launcherpresets") === "false" && !game.custom) {localStorage.setItem(game.title, false); if (game.title === gamepath.title) {localStorage.setItem(game.title, true)}};
        if (!localStorage.getItem(game.title) && game.active === false) {localStorage.setItem(game.title, game.active); return};
        if (localStorage.getItem(game.title) === "false") {return};

        const gameoption = document.createElement("div");
        gameoption.className = "dropdownOptions";
        gameoption.style.bottom = margincount + "vw";
        gameoption.addEventListener("click", () => {
            document.getElementById('gametitle').innerHTML = game.title;
            if (game.custom) {document.getElementById('gametitle').innerHTML = game.title.slice(4)};
            document.getElementById('gameversion').innerHTML = game.version;
            document.getElementById('gameicon').src = game.icon;
            gamelink = game.link
            if (path === "./assets/json/base.json") {selectedGame1 = JSON.stringify(game); localStorage.setItem("basegame", selectedGame1)};
            if (path === "./assets/json/modded.json") {selectedGame2 = JSON.stringify(game); localStorage.setItem("moddedgame", selectedGame2)};
            dropdowntoggle();
        });
        
        const gameoptioninner = document.createElement("div");
        gameoptioninner.className = "dropdownOption";
        const gameoptionicon = document.createElement("img");
        gameoptionicon.src = game.icon;
        
        const gameoptiontext = document.createElement("div");
        gameoptiontext.className = "dropdownOptionText";
        const gameoptiontitle = document.createElement("p");
        gameoptiontitle.className = "bolded";
        gameoptiontitle.innerHTML = game.title;
        if (game.custom) {gameoptiontitle.innerHTML = game.title.slice(4)};
        const gameoptionversion = document.createElement("p");
        gameoptionversion.innerHTML = game.version;
        
        gameoptiontext.appendChild(gameoptiontitle);
        gameoptiontext.appendChild(gameoptionversion);
        gameoptioninner.appendChild(gameoptionicon);
        gameoptioninner.appendChild(gameoptiontext);
        gameoption.appendChild(gameoptioninner);
        dropdown.appendChild(gameoption);
        margincount = margincount + 5;
};


function newinstallation(data) {
    const installationscreenheader = document.createElement("div");
    installationscreenheader.className = "bolded notescreenheader";
    installationscreenheader.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" onclick="closenotescreen()"><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M18 6l-12 12" /><path d="M6 6l12 12" /></svg>`
    const installationscreenheadertitle = document.createElement("p");
    installationscreenheadertitle.innerHTML = "Create New Installation";
    const installationscreenhr = document.createElement("hr");
    const installationscreendetails = document.createElement("div");
    installationscreendetails.className = "newinstallationdetails";
    const installationscreenicons = document.createElement("div");
    installationscreenicons.className = "newinstallationicons";
    fetch("./assets/json/icons.json").then((response) => response.json()).then((newicons) => {
        newicons.forEach((newicon) => {
            const newiconimg = document.createElement("img");
            newiconimg.src = newicon;
            newiconimg.className = "icon";
            newiconimg.addEventListener("click", () => {
                if (document.querySelector(".icon.selected")) {document.querySelector(".icon.selected").classList.remove("selected")};
                installationscreenicons.setAttribute("data-icon", newicon);
                newiconimg.classList.add("selected");
            });
            installationscreenicons.appendChild(newiconimg);
        });
        installationscreenicons.setAttribute("data-icon", newicons[0]);
        installationscreenicons.firstChild.classList.add("selected");
    });

    const installationscreennametitle = document.createElement("p");
    installationscreennametitle.className = "bolded newinstallationheader";
    installationscreennametitle.innerHTML = "NAME";
    const installationscreenname = document.createElement("input");
    installationscreenname.autocomplete = "off";
    installationscreenname.type = "text";
    installationscreenname.placeholder = "New Installation";
    installationscreenname.id = "installationscreenname";

    const installationscreenversion = document.createElement("p");
    installationscreenversion.className = "bolded newinstallationheader";
    installationscreenversion.innerHTML = "VERSION";
    const installationscreendropdown = document.createElement("select");
    installationscreendropdown.id = "installationscreendropdown";
    fetch(data).then((response) => response.json()).then((installs) => {
        installs.forEach((install) => {
            const installname = document.createElement("option");
            installname.innerHTML = install.title + "-" +install.version;
            installname.value = install.link;

            installationscreendropdown.appendChild(installname);
        });
    });

    const installationscreenfooter = document.createElement("div");
    installationscreenfooter.className = "newinstallationfooter";
    const installationscreenfooterhr = document.createElement("hr");
    const installationscreenfooterbuttons = document.createElement("div");
    installationscreenfooterbuttons.className = "newinstallationfooterbuttons";
    installationscreenfooterbuttons.innerHTML = `<div id="newinstallationcancel" class="classicbutton" onclick="closenotescreen();"><p class="bolded">Cancel</p></div><div id="newinstallationsave" class="greenbutton classicbutton" onclick="newinstallationsave();"><p class="bolded">Save</p></div>`;

    installationscreenheader.prepend(installationscreenheadertitle);
    installationscreenfooter.appendChild(installationscreenfooterhr);
    installationscreenfooter.appendChild(installationscreenfooterbuttons);
    installationscreendetails.appendChild(installationscreenicons);
    installationscreendetails.appendChild(installationscreennametitle);
    installationscreendetails.appendChild(installationscreenname);
    installationscreendetails.appendChild(installationscreenversion);
    installationscreendetails.appendChild(installationscreendropdown);
    externalmenu.appendChild(installationscreenheader);
    externalmenu.appendChild(installationscreenhr);
    externalmenu.appendChild(installationscreendetails);
    externalmenu.appendChild(installationscreenfooter);
    externalmenu.style.display = "flex";
};

function newinstallationsave(notsaving) {
    let customlaunchname = document.getElementById("installationscreenname").value;
    if (!customlaunchname) {customlaunchname = "New Installation";};
    let gamepath;
    if (localStorage.getItem("startupprofile") == 1) {gamepath = "basegame"};
    if (localStorage.getItem("startupprofile") == 2) {gamepath = "moddedgame"};
    let customlaunch = {
        "title": customlaunchersnumber + "cl" + customlaunchname,
        "version": document.getElementById("installationscreendropdown").selectedOptions[0].innerText,
        "icon": document.querySelector(".newinstallationicons").getAttribute("data-icon"),
        "link": document.getElementById("installationscreendropdown").value,
        "active": true,
        "custom": gamepath
    };
    let customlaunchers = JSON.parse(localStorage.getItem("customlaunchers"));
    customlaunchers.push(customlaunch.title);
    customlaunchersnumber++
    localStorage.setItem("customlaunchers", JSON.stringify(customlaunchers));
    localStorage.setItem("customlaunchersnumber", customlaunchersnumber);
    localStorage.setItem("c" + customlaunch.title, JSON.stringify(customlaunch));
    generatelauncher(customlaunch, launcher);
    if (!notsaving) {
        while (installations.firstChild) {installations.removeChild(installations.firstChild)};
        generatelaunchers(launcher);
    };
    closenotescreen();
};

function installationedit(data, title) {
    const installationscreenheader = document.createElement("div");
    installationscreenheader.className = "bolded notescreenheader";
    installationscreenheader.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" onclick="closenotescreen()"><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M18 6l-12 12" /><path d="M6 6l12 12" /></svg>`
    const installationscreenheadertitle = document.createElement("p");
    installationscreenheadertitle.innerHTML = "Edit Installation";
    const installationscreenhr = document.createElement("hr");
    const installationscreendetails = document.createElement("div");
    installationscreendetails.className = "newinstallationdetails";
    const installationscreenicons = document.createElement("div");
    installationscreenicons.className = "newinstallationicons";
    fetch("./assets/json/icons.json").then((response) => response.json()).then((newicons) => {
        newicons.forEach((newicon) => {
            const newiconimg = document.createElement("img");
            newiconimg.src = newicon;
            newiconimg.className = "icon";
            newiconimg.addEventListener("click", () => {
                if (document.querySelector(".icon.selected")) {document.querySelector(".icon.selected").classList.remove("selected")};
                installationscreenicons.setAttribute("data-icon", newicon);
                newiconimg.classList.add("selected");
            });
            installationscreenicons.appendChild(newiconimg);
        });
        installationscreenicons.setAttribute("data-icon", JSON.parse(localStorage.getItem("c" + title)).icon);
        installationscreenicons.querySelector("[src='"+ JSON.parse(localStorage.getItem("c" + title)).icon +"']").classList.add("selected");
    });

    const installationscreennametitle = document.createElement("p");
    installationscreennametitle.className = "bolded newinstallationheader";
    installationscreennametitle.innerHTML = "NAME";
    const installationscreenname = document.createElement("input");
    installationscreenname.value = title.slice(4);
    installationscreenname.autocomplete = "off";
    installationscreenname.type = "text";
    installationscreenname.placeholder = "New Installation";
    installationscreenname.id = "installationscreenname";

    const installationscreenversion = document.createElement("p");
    installationscreenversion.className = "bolded newinstallationheader";
    installationscreenversion.innerHTML = "VERSION";
    const installationscreendropdown = document.createElement("select");
    installationscreendropdown.id = "installationscreendropdown";
    fetch(data).then((response) => response.json()).then((installs) => {
        installs.forEach((install) => {
            const installname = document.createElement("option");
            installname.innerHTML = install.title + "-" +install.version;
            installname.value = install.link;

            installationscreendropdown.appendChild(installname);
        });
    }).then(() => {
        installationscreendropdown.value = JSON.parse(localStorage.getItem("c" + title)).link;
    });

    const installationscreenfooter = document.createElement("div");
    installationscreenfooter.className = "newinstallationfooter";
    const installationscreenfooterhr = document.createElement("hr");
    const installationscreenfooterbuttons = document.createElement("div");
    installationscreenfooterbuttons.className = "newinstallationfooterbuttons";
    installationscreenfooterbuttons.innerHTML = `<div id="newinstallationcancel" class="classicbutton" onclick="closenotescreen();"><p class="bolded">Cancel</p></div><div id="newinstallationsave" class="greenbutton classicbutton" onclick="localStorage.removeItem('c` + title + `'); localStorage.removeItem('` + title + `'); localStorage.setItem('customlaunchers', JSON.stringify(JSON.parse(localStorage.getItem('customlaunchers')).filter(item => item !== '` + title + `'))); newinstallationsave(false);"><p class="bolded">Save</p></div>`;

    installationscreenheader.prepend(installationscreenheadertitle);
    installationscreenfooter.appendChild(installationscreenfooterhr);
    installationscreenfooter.appendChild(installationscreenfooterbuttons);
    installationscreendetails.appendChild(installationscreenicons);
    installationscreendetails.appendChild(installationscreennametitle);
    installationscreendetails.appendChild(installationscreenname);
    installationscreendetails.appendChild(installationscreenversion);
    installationscreendetails.appendChild(installationscreendropdown);
    externalmenu.appendChild(installationscreenheader);
    externalmenu.appendChild(installationscreenhr);
    externalmenu.appendChild(installationscreendetails);
    externalmenu.appendChild(installationscreenfooter);
    externalmenu.style.display = "flex";
};

function installationdelete(title) {
    document.querySelector('.confrimationmenuscreen').classList.add("deleteinstallation");
    document.getElementById('confirmationmenu').style.display = 'flex';
    document.querySelector(".warningtitle").innerHTML = "Are you sure you want to delete?";
    document.querySelector(".warningdesc").innerHTML = title.slice(4);
    document.querySelector(".warningbutton").setAttribute("onclick", "installationdeleteconfirm('" + title + "')");
};

function installationdeleteconfirm(title) {
    localStorage.removeItem("c" + title);
    localStorage.removeItem(title);
    localStorage.setItem("customlaunchers", JSON.stringify(JSON.parse(localStorage.getItem("customlaunchers")).filter(item => item !== title)));
    while (installations.firstChild) {installations.removeChild(installations.firstChild)};
    generatelaunchers(launcher);
    document.getElementById('confirmationmenu').style.display = "none";
};

const installations = document.getElementById("installationsbox");
function generatelaunchers(path) {
    document.getElementById("newinstallationbutton").setAttribute("onclick", "newinstallation('" + path + "')");
    const gamedividertop = document.createElement("hr");
    installations.appendChild(gamedividertop);
    if (localStorage.getItem("launcherpresets") == "true") {
        fetch(path).then((response) => response.json()).then((data) => {data.forEach((game) => {
            generatelauncher(game, path);
        })}).then(() => {generatecustomlaunchers(path)});
    };
    if (localStorage.getItem("launcherpresets") == "false") {
        let gamepath;
        if (path === "./assets/json/base.json") {gamepath = JSON.parse(localStorage.getItem("basegame"))};
        if (path === "./assets/json/modded.json") {gamepath = JSON.parse(localStorage.getItem("moddedgame"))};
        generatelauncher(gamepath, path);
        generatecustomlaunchers(path);
    };
};

function generatecustomlaunchers(path) {
    if (localStorage.getItem("customlaunchers")) {
        let gamepath;
        if (path === "./assets/json/base.json") {gamepath = "basegame"};
        if (path === "./assets/json/modded.json") {gamepath = "moddedgame"};

        JSON.parse(localStorage.getItem("customlaunchers")).forEach((launcher) => {
            let game = JSON.parse(localStorage.getItem("c" + launcher));
            if (game.custom != gamepath) {return};
            generatelauncher(game, path);
        });
    };
};

function generatelauncher(game, path) {
    let gamepath;
    if (path === "./assets/json/base.json") {gamepath = JSON.parse(localStorage.getItem("basegame"))};
    if (path === "./assets/json/modded.json") {gamepath = JSON.parse(localStorage.getItem("moddedgame"))};

    const gameoption = document.createElement("div");
    gameoption.className = "installationOptions";
    const gameoptioninner = document.createElement("div");
    gameoptioninner.className = "installationOption";

    const gameinput = document.createElement("input");
    gameinput.className = "installationBox";
    gameinput.type = "checkbox";
    gameinput.addEventListener("change", () => {
        if (game.title === gamepath.title) {return};
        if (gameinput.checked) {game.active = true; localStorage.setItem(game.title, game.active); console.log("On")} 
        else {game.active = false; localStorage.setItem(game.title, game.active); console.log("Off")} 
    });
    if (!localStorage.getItem(game.title)) {localStorage.setItem(game.title, game.active)};
    if (localStorage.getItem(game.title) === 'true') {gameinput.checked = "checked"};

    const gameoptionicon = document.createElement("img");
    gameoptionicon.src = game.icon;
            
    const gameoptiontext = document.createElement("div");
    gameoptiontext.className = "installationOptionText";
    const gameoptiontitle = document.createElement("p");
    gameoptiontitle.className = "bolded";
    gameoptiontitle.innerHTML = game.title;
    if (game.custom) {
        gameoptiontitle.innerHTML = game.title.slice(4);
        const custombuttons = document.createElement("div");
        custombuttons.className = "editbuttons";
        const editbutton = document.createElement("div");
        editbutton.className = "classicbutton";
        editbutton.onclick = function(){installationedit(path, game.title)};
        const editbuttontext = document.createElement("p");
        editbuttontext.className = "bolded";
        editbuttontext.innerHTML = "Edit";
        const deletebutton = document.createElement("div");
        deletebutton.className = "redbutton classicbutton";
        deletebutton.onclick = function(){installationdelete(game.title)};
        const deletebuttontext = document.createElement("p");
        deletebuttontext.className = "bolded";
        deletebuttontext.innerHTML = "Delete";
        
        editbutton.appendChild(editbuttontext);
        deletebutton.appendChild(deletebuttontext);
        custombuttons.appendChild(editbutton);
        custombuttons.appendChild(deletebutton);
        gameoption.appendChild(custombuttons);
    };
    const gameoptionversion = document.createElement("p");
    gameoptionversion.innerHTML = game.version;
    const gamedivider = document.createElement("hr");

    gameoptiontext.appendChild(gameoptiontitle);
    gameoptiontext.appendChild(gameoptionversion);
    gameoptioninner.appendChild(gameinput);
    gameoptioninner.appendChild(gameoptionicon);
    gameoptioninner.appendChild(gameoptiontext);
    gameoption.prepend(gameoptioninner);
    installations.appendChild(gameoption);
    installations.appendChild(gamedivider);
}

const faqs = document.getElementById("faqbox");
function generatefaqs() {
    fetch("./assets/json/faqs.json").then((response) => response.json()).then((data) => {
        data.forEach((game) => {
            const faqoption = document.createElement("div");
            faqoption.className = "faqoption";

            const faqquestion = document.createElement("div");
            faqquestion.className = "bolded faqtext";
            const faqquestionsymbol = document.createElement("p");
            faqquestionsymbol.className = "faqsymbol";
            faqquestionsymbol.innerHTML = "Q";
            const faqquestiontext = document.createElement("p");
            faqquestiontext.innerHTML = game.question;

            const faqanswer = document.createElement("div");
            faqanswer.className = "faqtext";
            const faqanswersymbol = document.createElement("p");
            faqanswersymbol.className = "bolded faqsymbol";
            faqanswersymbol.innerHTML = "A";
            const faqanswertext = document.createElement("p");
            faqanswertext.innerHTML = game.answer;

            faqquestion.appendChild(faqquestionsymbol);
            faqquestion.appendChild(faqquestiontext);
            faqanswer.appendChild(faqanswersymbol);
            faqanswer.appendChild(faqanswertext);
            faqoption.appendChild(faqquestion);
            faqoption.appendChild(faqanswer);
            faqs.appendChild(faqoption);
        }
        )
    })
};


const notes = document.getElementById("patchnotesbox");
const externalmenu = document.getElementById("externalmenu");
function generatenotes() {
	document.getElementById("p").parentElement.innerHTML = "<input class=\"versionBox\" type=\"checkbox\" onchange=\"sortnote('game')\" checked><p id=\"gameselect\">Game Releases</p><input class=\"versionBox\" type=\"checkbox\" onchange=\"sortnote('site')\" checked><p id=\"siteselect\" >Site Releases</p><input id=\"hotfixselect\" class=\"versionBox\" type=\"checkbox\" onchange=\"sortnote('hotfix')\" checked><p id=\"p\">Hotfixes</p>";
    fetch("./assets/json/patchnotes.json").then((response) => response.json()).then((data) => {
        data.forEach((note) => {
            const patchnote = document.createElement("div");
            patchnote.className = "patchnote";
            patchnote.setAttribute('data-note-type', note.type);
            patchnote.addEventListener("click", () => {
                const notescreenheader = document.createElement("div");
                notescreenheader.className = "bolded notescreenheader";
                notescreenheader.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" onclick="closenotescreen()"><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M18 6l-12 12" /><path d="M6 6l12 12" /></svg>`
                const notescreenheadertitle = document.createElement("p");
                notescreenheadertitle.innerHTML = "Patch Notes " + note.title + " " + note.version;
                const notescreenhr = document.createElement("hr");

                const notescreendetails = document.createElement("div");
                notescreendetails.className = "notescreendetails";
                const notescreendate = document.createElement("p");
                notescreendate.className = "date";
                notescreendate.innerHTML = note.date;
                const notescreendescription = document.createElement("p");
                notescreendescription.className = "bolded notescreenheader";
                notescreendescription.innerHTML = note.description;

                const notescreenlist = document.createElement("ul");
                note.notes.forEach((item) => {
                    const noteitem = document.createElement("li");
                    noteitem.innerHTML = item;
                    notescreenlist.appendChild(noteitem);
                });

                notescreenheader.prepend(notescreenheadertitle);
                notescreendetails.appendChild(notescreendate);
                notescreendetails.appendChild(notescreendescription);
                notescreendetails.appendChild(notescreenlist);
                externalmenu.appendChild(notescreenheader);
                externalmenu.appendChild(notescreenhr);
                externalmenu.appendChild(notescreendetails);
                externalmenu.style.display = "flex";
            });

            const patchnoteimg = document.createElement("img");
            patchnoteimg.src = "./assets/images/" + note.icon;

            const patchnotedetails = document.createElement("div");
            patchnotedetails.className = "bolded patchnotedetails";
            const notedetailtitle = document.createElement("p");
            notedetailtitle.innerHTML = note.title;
            const notedetailversion = document.createElement("p");
            notedetailversion.innerHTML = note.version;

            patchnotedetails.appendChild(notedetailtitle);
            patchnotedetails.appendChild(notedetailversion);
            patchnote.appendChild(patchnoteimg);
            patchnote.appendChild(patchnotedetails);
            notes.appendChild(patchnote);
        });
        if (gamenote == false) { document.querySelectorAll('[data-note-type="game"]').forEach(element => {element.style.display = 'none'})};
        if (sitenote == false) { document.querySelectorAll('[data-note-type="site"]').forEach(element => {element.style.display = 'none'})};
        if (hotfixnote == false) { document.querySelectorAll('[data-note-type="hotfix"]').forEach(element => {element.style.display = 'none'})};
    });
};



const servers = document.getElementById("serversbox");
function generateservers() {
	while (servers.firstChild) {servers.removeChild(servers.firstChild)};
    fetch("./assets/json/servers.json").then((response) => response.json()).then((data) => {
    	shuffle(data)
        data.forEach((server) => {
            const serverdiv = document.createElement("div");
            serverdiv.className = "server";
            serverdiv.setAttribute('data-server-type', server.type);
            serverdiv.addEventListener("click", () => {
                const serverscreenheader = document.createElement("div");
                serverscreenheader.className = "bolded serverscreenheader";
                serverscreenheader.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" onclick="closeserverscreen()"><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M18 6l-12 12" /><path d="M6 6l12 12" /></svg>`
                const serverscreenheadertitle = document.createElement("p");
                serverscreenheadertitle.innerHTML = "Server " + server.title + " for " + server.version;
                const serverscreenhr = document.createElement("hr");

                const serverscreendetails = document.createElement("div");
                serverscreendetails.className = "serverscreendetails";
                const serverscreendescription = document.createElement("p");
                serverscreendescription.className = "bolded serverscreenheader";
                serverscreendescription.innerHTML = server.description;
				const copyipbutton = document.createElement("div");
				copyipbutton.className = "copyipbutton";
				copyipbutton.onclick = () => navigator.clipboard.writeText(server.ip);
                const text = document.createElement("p");
                text.className = "bolded";
                text.innerHTML = "Copy IP";
                const logoimgdiv = document.createElement("div");
                logoimgdiv.className = "logoimgdiv";
                const logoimg = document.createElement("img");
                logoimg.className = "logoimg"
                logoimg.src = "./assets/images/" + server.icon

                const serverscreenlist = document.createElement("ul");
                server.notes.forEach((item) => {
                    const noteitem = document.createElement("li");
                    noteitem.innerHTML = item;
                    serverscreenlist.appendChild(noteitem);
                });
                serverscreenheader.prepend(serverscreenheadertitle);
                serverscreendetails.appendChild(serverscreendescription);
                serverscreendetails.appendChild(serverscreenlist);
                copyipbutton.appendChild(text);
                logoimgdiv.appendChild(logoimg);
                externalmenu.appendChild(serverscreenheader);
                externalmenu.appendChild(copyipbutton);
                externalmenu.appendChild(logoimgdiv);
                externalmenu.appendChild(serverscreenhr);
                externalmenu.appendChild(serverscreendetails);
                externalmenu.style.display = "flex";
            });

            const serverimg = document.createElement("img");
            serverimg.src = "./assets/images/" + server.icon;

            const serverdetails = document.createElement("div");
            serverdetails.className = "bolded serverdetails";
            const serverdetailtitle = document.createElement("p");
            serverdetailtitle.innerHTML = server.title;
            const serverdetailversion = document.createElement("p");
            serverdetailversion.innerHTML = server.version;

            serverdetails.appendChild(serverdetailtitle);
            serverdetails.appendChild(serverdetailversion);
            serverdiv.appendChild(serverimg);
            serverdiv.appendChild(serverdetails);
            servers.appendChild(serverdiv);
        });
        if (onepointeight == false) { document.querySelectorAll('[data-server-type="1.8.8"]').forEach(element => {element.style.display = 'none'})};
        if (onepointtwelve == false) { document.querySelectorAll('[data-server-type="1.12.2"]').forEach(element => {element.style.display = 'none'})};
        if (other == false) { document.querySelectorAll('[data-server-type="other"]').forEach(element => {element.style.display = 'none'})};
    });
};

function generaterecentnote() {
    fetch("./assets/json/patchnotes.json").then((response) => response.json()).then((data) => {
        const note = data[0];
            const notescreenheader = document.createElement("div");
            notescreenheader.className = "bolded notescreenheader";
            notescreenheader.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" onclick="closenotescreen()"><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M18 6l-12 12" /><path d="M6 6l12 12" /></svg>`
            const notescreenheadertitle = document.createElement("p");
            notescreenheadertitle.innerHTML = "Patch Notes " + note.title + " " + note.version;
            const notescreenhr = document.createElement("hr");

            const notescreendetails = document.createElement("div");
            notescreendetails.className = "notescreendetails";
            const notescreendate = document.createElement("p");
            notescreendate.className = "date";
            notescreendate.innerHTML = note.date;
            const notescreendescription = document.createElement("p");
            notescreendescription.className = "bolded notescreenheader";
            notescreendescription.innerHTML = note.description;

            const notescreenlist = document.createElement("ul");
            note.notes.forEach((item) => {
                const noteitem = document.createElement("li");
                noteitem.innerHTML = item;
                notescreenlist.appendChild(noteitem);
            });

            notescreenheader.prepend(notescreenheadertitle);
            notescreendetails.appendChild(notescreendate);
            notescreendetails.appendChild(notescreendescription);
            notescreendetails.appendChild(notescreenlist);
            externalmenu.appendChild(notescreenheader);
            externalmenu.appendChild(notescreenhr);
            externalmenu.appendChild(notescreendetails);
            externalmenu.style.display = "flex";
    })
};

// Patchnote Functions

let gamenote = true
let sitenote = true
let hotfixnote = true
function sortnote(type) {
    if (type === "site") {
        if (sitenote == true) { document.querySelectorAll('[data-note-type="site"]').forEach(element => {element.style.display = 'none';}); sitenote = false;}
        else if (sitenote == false) { document.querySelectorAll('[data-note-type="site"]').forEach(element => {element.style.display = 'flex';}); sitenote = true;}
    };
    if (type === "game") {
        if (gamenote == true) { document.querySelectorAll('[data-note-type="game"]').forEach(element => {element.style.display = 'none';}); gamenote = false; }
        else if (gamenote == false) { document.querySelectorAll('[data-note-type="game"]').forEach(element => {element.style.display = 'flex';}); gamenote = true; }
    };
    if (type === "hotfix") {
        if (hotfixnote == true) { document.querySelectorAll('[data-note-type="hotfix"]').forEach(element => {element.style.display = 'none';}); hotfixnote = false; }
        else if (hotfixnote == false) { document.querySelectorAll('[data-note-type="hotfix"]').forEach(element => {element.style.display = 'flex';}); hotfixnote = true; }
    };
}

let jsdownload = true
let wasmdownload = true


let onepointeight = onepointtwelve = other = true;
function sortserver(type) {
    if (type === "1.8.8") {
        if (onepointeight == true) { document.querySelectorAll('[data-server-type="1.8.8"]').forEach(element => {element.style.display = 'none';}); onepointeight = false;}
        else if (onepointeight == false) { document.querySelectorAll('[data-server-type="1.8.8"]').forEach(element => {element.style.display = 'flex';}); onepointeight = true;}
    };
    if (type === "1.12.2") {
        if (onepointtwelve == true) { document.querySelectorAll('[data-server-type="1.12.2"]').forEach(element => {element.style.display = 'none';}); onepointtwelve = false; }
        else if (onepointtwelve == false) { document.querySelectorAll('[data-server-type="1.12.2"]').forEach(element => {element.style.display = 'flex';}); onepointtwelve = true; }
    };
    if (type === "other") {
        if (other == true) { document.querySelectorAll('[data-server-type="other"]').forEach(element => {element.style.display = 'none';}); other = false; }
        else if (other == false) { document.querySelectorAll('[data-server-type="other"]').forEach(element => {element.style.display = 'flex';}); other = true; }
    };
}

function closenotescreen() {
    externalmenu.style.display = "none";
    while (externalmenu.firstChild) {externalmenu.removeChild(externalmenu.firstChild)};
}
function closeserverscreen() {
    externalmenu.style.display = "none";
    while (externalmenu.firstChild) {externalmenu.removeChild(externalmenu.firstChild)};
}

// Game Edition Selected
let launcher = "./assets/json/base.json";
if (!localStorage.getItem("startupprofile")) {
    localStorage.setItem("startupprofile", "1");
}

if (localStorage.getItem("startupprofile") === "1") {webedition()};
if (localStorage.getItem("startupprofile") === "2") {moddededition()};
if (localStorage.getItem("startupprofile") === "4") {creditsmenu()};
if (localStorage.getItem("startupprofile") === "5") {settingsmenu()};
if (localStorage.getItem("startupprofile") === "6") {serversmenu()};


function webedition(){
    launcher = "./assets/json/base.json";
    localStorage.setItem("startupprofile", "1");
    resetTabSelected();
    generateprofile(1);
    generatelaunchers(launcher);
    document.getElementById('game-bg').style.backgroundImage = 'url(./assets/images/web-edition.png)';
    document.getElementById('game-title').src = './assets/images/web-title.png';
    document.getElementById('gameedition').innerHTML = 'EAGLERCRAFT WEB EDITION';
    document.getElementById('header7').style.display = 'none';
    document.getElementById('header8').style.display = 'none';
    document.getElementById('header9').style.display = 'none';
    document.getElementById('header10').style.display = 'none';
    document.getElementById('header11').style.display = 'none';
    document.getElementById('gtabs2').classList.add('selected');
    playheader();
}
function moddededition(){
    launcher = "./assets/json/modded.json";
    localStorage.setItem("startupprofile", "2");
    resetTabSelected();
    generateprofile(2);
    generatelaunchers(launcher);
    document.getElementById('game-bg').style.backgroundImage = 'url(./assets/images/modded-edition.jpg)';
    document.getElementById('game-title').src = './assets/images/modded-title.png';
    document.getElementById('gameedition').innerHTML = 'EAGLERCRAFT MODDED';
    document.getElementById('header7').style.display = 'none';
    document.getElementById('header8').style.display = 'none';
    document.getElementById('header9').style.display = 'none';
    document.getElementById('header10').style.display = 'none';
    document.getElementById('header11').style.display = 'none';
    document.getElementById('gtabs3').classList.add('selected');
    playheader();
}
function serversmenu(){
    localStorage.setItem("startupprofile", "6");
    resetTabSelected();
    document.getElementById('gameedition').innerHTML = 'Servers';
    document.getElementById('header1').style.display = 'none';
    document.getElementById('header3').style.display = 'none';
    document.getElementById('header4').style.display = 'none';
    document.getElementById('header5').style.display = 'none';
    document.getElementById('header6').style.display = 'none';
    document.getElementById('header7').style.display = 'none';
    document.getElementById('header8').style.display = 'none';
    document.getElementById('header9').style.display = 'none';
    document.getElementById('header10').style.display = 'none';
    document.getElementById('gtabs7').classList.add('selected');
    serversheader();
}
function creditsmenu(){
    localStorage.setItem("startupprofile", "4");
    resetTabSelected();
    document.getElementById('gameedition').innerHTML = 'CREDITS/CONTRIBUTORS';
    document.getElementById('header1').style.display = 'none';
    document.getElementById('header3').style.display = 'none';
    document.getElementById('header4').style.display = 'none';
    document.getElementById('header5').style.display = 'none';
    document.getElementById('header6').style.display = 'none';
    document.getElementById('header9').style.display = 'none';
    document.getElementById('header10').style.display = 'none';
    document.getElementById('header11').style.display = 'none';
    document.getElementById('gtabs5').classList.add('selected');
    contributorsheader();
}
function settingsmenu(){
    localStorage.setItem("startupprofile", "5");
    resetTabSelected();
    document.getElementById('gameedition').innerHTML = 'SETTINGS';
    document.getElementById('header1').style.display = 'none';
    document.getElementById('header3').style.display = 'none';
    document.getElementById('header4').style.display = 'none';
    document.getElementById('header5').style.display = 'none';
    document.getElementById('header6').style.display = 'none';
    document.getElementById('header7').style.display = 'none';
    document.getElementById('header8').style.display = 'none';
    document.getElementById('header11').style.display = 'none';
    document.getElementById('gtabs6').classList.add('selected');
    generalsettingsheader();
}

// Header Options
function playheader(){
	localStorage.setItem("header", "play")
    resetHeaderSelected();
    generategames(launcher);
    document.getElementById('game-bg').style.display = "flex";
    document.getElementById('gameSelection').style.display = "flex";
    document.getElementById('header1').classList.add('selected');
}
function faqsheader(){
	localStorage.setItem("header", "faqs")
    resetHeaderSelected();
    document.getElementById('faq').style.display = "flex";
    document.getElementById('header3').classList.add('selected');
}
function installationheader(){
	localStorage.setItem("header", "installation")
    resetHeaderSelected();
    document.getElementById('installations').style.display = "flex";
    document.getElementById('header4').classList.add('selected');
}
function skinsheader(){
	localStorage.setItem("header", "skins")
    resetHeaderSelected();
    document.getElementById('skineditor').style.display = "flex";
    document.getElementById("skinsiframe").style.display = "flex";
    document.getElementById('header5').classList.add('selected');
    document.getElementById("skinsiframe").src = "./skineditor/";
}
function patchnotesheader(){
	localStorage.setItem("header", "patchnotes")
    resetHeaderSelected();
    generatenotes();
    document.getElementById('patchNotes').style.display = "flex";
    document.getElementById('header6').classList.add('selected');
}
function serversheader(){
	localStorage.setItem("header", "servers")
    resetHeaderSelected();
    generateservers();
    document.getElementById('servers').style.display = "flex";
    document.getElementById('header11').classList.add('selected');
}
function contributorsheader(){
	localStorage.setItem("header", "contributors")
    resetHeaderSelected();
    document.getElementById('contributors').style.display = "flex";
    document.getElementById('header7').classList.add('selected');
}
function creditsheader(){
	localStorage.setItem("header", "credits")
    resetHeaderSelected();
    document.getElementById('credits').style.display = "flex";
    document.getElementById('header8').classList.add('selected');
}
function generalsettingsheader(){
	localStorage.setItem("header", "generalsettings")
    resetHeaderSelected();
    document.getElementById('settings').style.display = "flex";
    document.getElementById('generalsettings').style.display = "block";
    document.getElementById('header9').classList.add('selected');
}
function aboutsettingsheader(){
	localStorage.setItem("header", "aboutsettings")
    resetHeaderSelected();
    document.getElementById('settings').style.display = "flex";
    document.getElementById('aboutsettings').style.display = "block";
    document.getElementById('header10').classList.add('selected');
}


// Dropdown game options toggle
function dropdowntoggle(){
    if (dropdown.style.visibility === 'hidden') {
        dropdown.style.visibility = 'visible';
        document.getElementById('dropdownuparrow').innerHTML = '<svg  xmlns="http://www.w3.org/2000/svg"  width="24"  height="24"  viewBox="0 0 20 20"  fill="none"  stroke="currentColor"  stroke-width="2"  stroke-linecap="round"  stroke-linejoin="round"  class="dropdownIcon"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M6 15l6 -6l6 6" /></svg>';
    } else {
        dropdown.style.visibility = 'hidden'; 
        document.getElementById('dropdownuparrow').innerHTML = '<svg  xmlns="http://www.w3.org/2000/svg"  width="24"  height="24"  viewBox="0 0 20 20"  fill="none"  stroke="currentColor"  stroke-width="2"  stroke-linecap="round"  stroke-linejoin="round"  class="dropdownIcon"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M6 9l6 6l6 -6" /></svg>';
    }
}

// Resets certain UI aspects 
function resetTabSelected() {
    while (dropdown.firstChild) {dropdown.removeChild(dropdown.firstChild)};
    while (installations.firstChild) {installations.removeChild(installations.firstChild)};
    for (var i = 1; i < 8; i++) { 
        let gtabs = document.getElementById('gtabs' + [i]);
        if (gtabs) gtabs.classList.remove('selected');
    };
    for (var i = 1; i < 14; i++) { 
        let headers = document.getElementById('header' + [i]);
        if (headers) headers.style.display = "block";
    };
    document.getElementById('settings').style.display = "none";
    document.getElementById('servers').style.display = "none";
}

function resetHeaderSelected() {
    while (dropdown.firstChild) {dropdown.removeChild(dropdown.firstChild)};
    while (notes.firstChild) {notes.removeChild(notes.firstChild)};
    for (var i = 1; i < 14; i++) { 
        let headers = document.getElementById('header' + [i]);
        if (headers) headers.classList.remove('selected'); 
    };
    document.getElementById('game-bg').style.display = "none";
    document.getElementById('gameSelection').style.display = "none";
    document.getElementById('faq').style.display = "none";
        document.getElementById('installations').style.display = "none";
    document.getElementById('patchNotes').style.display = "none";
    document.getElementById('credits').style.display = "none";
    document.getElementById('contributors').style.display = "none";
    document.getElementById('generalsettings').style.display = "none";
    document.getElementById('aboutsettings').style.display = "none";
    document.getElementById("skineditor").style.display = "none";
    document.getElementById("skinsiframe").src = "about:blank";
}

// Prevents touchscreen move
window.addEventListener("scroll", preventMotion, false);
window.addEventListener("touchmove", preventMotion, false);

function preventMotion(event)
{
    window.scrollTo(0, 0);
    event.preventDefault();
    event.stopPropagation();
}

// Basic Settings
const newtabcheckbox = document.getElementById("launchnewtab");
const presetscheckbox = document.getElementById("launcherpresets");
let target = ""
if (localStorage.getItem("launcherpresets")) {
    if (localStorage.getItem("launcherpresets") == 'true') {
        presetscheckbox.checked = true;
    }
    else if (localStorage.getItem("launcherpresets") == 'false') {
        presetscheckbox.checked = false;
    }
    if (localStorage.getItem("launchnewtab") == 'true') {
        newtabcheckbox.checked = true;
        target = "_blank";
    }
    if (localStorage.getItem("launchnewtab") == 'false') {
        newtabcheckbox.checked = false;
        target = "_self";
    }
};
function launchnewtab() {
	if (newtabcheckbox.checked) {
		localStorage.setItem("launchnewtab", true)
		target = "_blank"
	}
    else {
    	localStorage.setItem("launchnewtab", false)
    	target = "_self"
    };
};

async function openmc() {
	const w = window.open(gamelink, target)
};
function presetlaunchers() {
    if (presetscheckbox.checked) {
        localStorage.setItem("launcherpresets", true);
        fetch("./assets/json/base.json").then((response) => response.json()).then((data) => {data.forEach((game) => {
            if (game.active == true) {localStorage.setItem(game.title, true)};
        })});
        fetch("./assets/json/modded.json").then((response) => response.json()).then((data) => {data.forEach((game) => {
            if (game.active == true) {localStorage.setItem(game.title, true)};
        })});
        return
    }
    else {
        localStorage.setItem("launcherpresets", false);
        fetch("./assets/json/base.json").then((response) => response.json()).then((data) => {data.forEach((game) => {
            if (game.title === JSON.parse(localStorage.getItem("basegame")).title) {return};
            localStorage.setItem(game.title, false);
        })});
        fetch("./assets/json/modded.json").then((response) => response.json()).then((data) => {data.forEach((game) => {
            if (game.title === JSON.parse(localStorage.getItem("moddedgame")).title) {return};
            localStorage.setItem(game.title, false);
        })});
    };
};




// Username Generator
let username = document.getElementById('username');
if (localStorage.getItem("username")) {
    username.innerHTML = localStorage.getItem("username");
    document.getElementById("usernameinput").value = localStorage.getItem("username");
};

function usernamechange() {
    localStorage.setItem("username", document.getElementById("usernameinput").value);
    username.innerHTML = localStorage.getItem("username");
};

// Clear Local Storage

function confirmationcancel() {
    document.getElementById('confirmationmenu').style.display = "none";
};

if (selectedHeader && window[selectedHeader + "header"]) {
	const name = selectedHeader + "header"
	window[name]();
}

generatefaqs();

