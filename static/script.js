
/* =========================================================
   0. API CONFIGURATION
   ========================================================= */

// Frontend is served by FastAPI, so use the same origin.
const API_URL = window.location.origin;


/* =========================================================
   1. DOM ELEMENTS
   ========================================================= */

const songInput       = document.getElementById("songName");
const artistInput     = document.getElementById("artistName");
const suggestionsDiv  = document.getElementById("songSuggestions");
const kSelect         = document.getElementById("k");
const diversitySlider = document.getElementById("diversity");
const diversityField  = document.getElementById("diversityField");
const diversityValue  = document.getElementById("diversityValue");
const barPersonalized = document.getElementById("barPersonalized");
const barDiverse      = document.getElementById("barDiverse");
const recommendBtn    = document.getElementById("recommendBtn");
const statusDiv       = document.getElementById("status");
const resultsDiv      = document.getElementById("results");


/* =========================================================
   2. FLOATING MUSIC NOTES
   ========================================================= */

(function createMusicNotes() {
    const notesContainer = document.getElementById("musicNotes");

    if (!notesContainer) return;

    const symbols = ["♪", "♫", "♬", "🎵", "🎶"];

    for (let i = 0; i < 15; i++) {
        const note = document.createElement("div");

        note.className = "note";
        note.textContent =
            symbols[Math.floor(Math.random() * symbols.length)];

        note.style.left = Math.random() * 100 + "%";
        note.style.fontSize = (16 + Math.random() * 20) + "px";
        note.style.animationDuration = (10 + Math.random() * 15) + "s";
        note.style.animationDelay = (Math.random() * 10) + "s";

        notesContainer.appendChild(note);
    }
})();


/* =========================================================
   3. DIVERSITY SLIDER
   ========================================================= */

function updateDiversityBars() {
    const d = parseInt(diversitySlider.value, 10);

    diversityValue.textContent = d;

    const personalizedPct = (10 - d) * 10;
    const diversePct = d * 10;

    barPersonalized.style.width = personalizedPct + "%";
    barDiverse.style.width = diversePct + "%";

    barPersonalized.textContent =
        personalizedPct ? personalizedPct + "%" : "";

    barDiverse.textContent =
        diversePct ? diversePct + "%" : "";
}

diversitySlider.addEventListener("input", updateDiversityBars);

updateDiversityBars();


/* =========================================================
   4. STATUS HELPER
   ========================================================= */

function setStatus(type, message) {
    statusDiv.className = type;
    statusDiv.textContent = message;
    statusDiv.style.display = message ? "block" : "none";
}


/* =========================================================
   5. SONG AUTOCOMPLETE
   ========================================================= */

let debounceTimer = null;
let suggestionController = null;


// Hide suggestions
function hideSuggestions() {
    suggestionsDiv.innerHTML = "";
    suggestionsDiv.classList.remove("show");
}


// Select a song and fill both input fields
function selectSuggestion(song) {
    songInput.value = song.song_name;
    artistInput.value = song.artist_name;

    hideSuggestions();

    songInput.focus();
}


// Display suggestions returned by FastAPI
function displaySuggestions(songs) {
    suggestionsDiv.innerHTML = "";

    if (!Array.isArray(songs) || songs.length === 0) {
        const emptyMessage = document.createElement("div");

        emptyMessage.className = "suggestion-empty";
        emptyMessage.textContent = "No matching songs found.";

        suggestionsDiv.appendChild(emptyMessage);
        suggestionsDiv.classList.add("show");

        return;
    }

    songs.forEach((song) => {
        const item = document.createElement("div");

        item.className = "suggestion-item";

        const songName = document.createElement("strong");
        songName.textContent = song.song_name;

        const artistName = document.createElement("span");
        artistName.textContent = song.artist_name;

        item.appendChild(songName);
        item.appendChild(artistName);

        // Click suggestion to fill song and artist
        item.addEventListener("click", () => {
            selectSuggestion(song);
        });

        suggestionsDiv.appendChild(item);
    });

    suggestionsDiv.classList.add("show");
}


// Listen to song input
songInput.addEventListener("input", () => {

    // Cancel previous timer
    clearTimeout(debounceTimer);

    // Cancel previous API request
    if (suggestionController) {
        suggestionController.abort();
        suggestionController = null;
    }

    const query = songInput.value.trim();

    // Wait until at least 2 characters are entered
    if (query.length < 2) {
        hideSuggestions();
        return;
    }

    // Wait 300ms before making the API request
    debounceTimer = setTimeout(async () => {

        const controller = new AbortController();
        suggestionController = controller;

        try {
            const response = await fetch(
                `${API_URL}/suggest?q=${encodeURIComponent(query)}`,
                {
                    signal: controller.signal
                }
            );

            if (!response.ok) {
                throw new Error("Unable to fetch song suggestions.");
            }

            const songs = await response.json();

            // Ignore outdated search results
            if (
                songInput.value.trim() === query &&
                suggestionController === controller
            ) {
                displaySuggestions(songs);
            }

        } catch (error) {

            if (error.name === "AbortError") {
                return;
            }

            console.error("Autocomplete error:", error);

            hideSuggestions();

        } finally {

            if (suggestionController === controller) {
                suggestionController = null;
            }
        }

    }, 300);
});


// Hide suggestions when clicking outside
document.addEventListener("click", (event) => {

    if (
        !songInput.contains(event.target) &&
        !suggestionsDiv.contains(event.target)
    ) {
        hideSuggestions();
    }

});


// Hide suggestions with Escape key
songInput.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {
        hideSuggestions();
    }

});


/* =========================================================
   6. AUDIO PREVIEW HELPER
   ========================================================= */

/* =========================================================
   6. AUDIO PREVIEW HELPER
   ========================================================= */

// Keep track of the currently playing audio
let currentlyPlayingAudio = null;

function createAudioPreview(url) {

    if (typeof url === "string" && url.trim()) {

        try {
            const parsedUrl = new URL(url, window.location.origin);

            if (
                parsedUrl.protocol === "http:" ||
                parsedUrl.protocol === "https:"
            ) {
                const audio = document.createElement("audio");

                audio.controls = true;
                audio.preload = "none";
                audio.src = parsedUrl.href;

                // Stop other audio players when this one starts
                audio.addEventListener("play", () => {

                    if (
                        currentlyPlayingAudio &&
                        currentlyPlayingAudio !== audio
                    ) {
                        currentlyPlayingAudio.pause();
                        currentlyPlayingAudio.currentTime = 0;
                    }

                    currentlyPlayingAudio = audio;
                });

                // Clear reference when current audio finishes
                audio.addEventListener("ended", () => {
                    if (currentlyPlayingAudio === audio) {
                        currentlyPlayingAudio = null;
                    }
                });

                return audio;
            }

        } catch (error) {
            console.warn("Invalid audio preview URL:", url);
        }
    }

    const message = document.createElement("span");

    message.textContent = "No preview available";
    message.style.opacity = "0.6";
    message.style.fontSize = "13px";
    message.style.display = "block";
    message.style.marginTop = "12px";

    return message;
}

/* =========================================================
   7. RENDER RECOMMENDATIONS
   ========================================================= */

function renderRecommendations(engine, recommendations) {

    resultsDiv.innerHTML = "";

    if (!Array.isArray(recommendations) || recommendations.length === 0) {
        setStatus("error", "No recommendations found.");
        return;
    }


    // Currently Playing - First Song

    const firstSong = recommendations[0];

    const currentSection = document.createElement("div");
    currentSection.className = "currently-playing-section";

    const albumArt = document.createElement("div");
    albumArt.className = "album-art playing";
    albumArt.textContent = "🎵";

    const currentInfo = document.createElement("div");
    currentInfo.className = "current-info";

    const sectionTitle = document.createElement("div");
    sectionTitle.className = "section-title";
    sectionTitle.appendChild(document.createTextNode("Currently Playing "));

    const equalizer = document.createElement("span");
    equalizer.className = "equalizer";

    for (let i = 0; i < 4; i++) {
        equalizer.appendChild(document.createElement("span"));
    }

    sectionTitle.appendChild(equalizer);

    const currentName = document.createElement("strong");
    currentName.textContent = firstSong.name;

    const currentArtist = document.createElement("span");
    currentArtist.textContent = "by " + firstSong.artist;

    currentInfo.appendChild(sectionTitle);
    currentInfo.appendChild(currentName);
    currentInfo.appendChild(currentArtist);
    currentInfo.appendChild(
        createAudioPreview(firstSong.spotify_preview_url)
    );

    currentSection.appendChild(albumArt);
    currentSection.appendChild(currentInfo);

    resultsDiv.appendChild(currentSection);


    // Up Next - Remaining Songs

    if (recommendations.length > 1) {

        const upNextSection = document.createElement("div");
        upNextSection.className = "up-next-section";

        const nextTitle = document.createElement("div");
        nextTitle.className = "section-title";
        nextTitle.textContent = "Up Next 🎵";

        upNextSection.appendChild(nextTitle);

        recommendations.slice(1).forEach((song, idx) => {

            const pos = idx + 2;

            const card = document.createElement("div");
            card.className = "song-card";
            card.style.animationDelay = (idx * 0.06) + "s";

            const number = document.createElement("span");
            number.className = "song-number";
            number.textContent = pos;

            const songInfo = document.createElement("div");
            songInfo.className = "song-info";

            const songName = document.createElement("strong");
            songName.textContent = song.name;

            const artistName = document.createElement("span");
            artistName.textContent = "by " + song.artist;

            songInfo.appendChild(songName);
            songInfo.appendChild(artistName);

            card.appendChild(number);
            card.appendChild(songInfo);
            card.appendChild(
                createAudioPreview(song.spotify_preview_url)
            );

            upNextSection.appendChild(card);

        });

        resultsDiv.appendChild(upNextSection);
    }
}


/* =========================================================
   8. RECOMMENDATION BUTTON
   ========================================================= */

recommendBtn.addEventListener("click", async () => {

    const song_name = songInput.value.trim();
    const artist_name = artistInput.value.trim();

    const k = parseInt(kSelect.value, 10);
    const diversity = parseInt(diversitySlider.value, 10);


    // Validate inputs
    if (!song_name || !artist_name) {

        setStatus(
            "info",
            "Please enter both song name and artist name."
        );

        return;
    }


    // Hide suggestions
    hideSuggestions();

    // Disable button during API request
    recommendBtn.disabled = true;

    setStatus("info", "Loading recommendations...");


    // Skeleton loader
    resultsDiv.innerHTML = `
        <div class="skeleton-container">
            <div class="skeleton" style="height:120px;"></div>
            <div class="skeleton"></div>
            <div class="skeleton"></div>
            <div class="skeleton"></div>
        </div>
    `;


    try {

        const response = await fetch(`${API_URL}/recommend`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                song_name,
                artist_name,
                k,
                diversity
            })

        });


        const data = await response.json().catch(() => ({}));


        if (!response.ok) {
            throw new Error(
                data.detail || "Something went wrong."
            );
        }


        // Show diversity chart only for hybrid engine
        if (data.engine === "hybrid") {

            diversityField.style.display = "flex";
            updateDiversityBars();

        } else {

            diversityField.style.display = "none";

        }


        setStatus(
            "success",
            `Found ${data.recommendations.length} recommendations using ${data.engine} filtering.`
        );


        renderRecommendations(
            data.engine,
            data.recommendations
        );


    } catch (err) {

        setStatus("error", err.message);
        resultsDiv.innerHTML = "";

    } finally {

        recommendBtn.disabled = false;

    }

});
