// ---------------- 1. NAVIGATION & SPA ROUTING ---------------- //
function navigateTo(id) {
    var secs = document.querySelectorAll(".page-section");
    for (var i = 0; i < secs.length; i++) {
        secs[i].classList.remove("active");
    }
    var navs = document.querySelectorAll(".nav-item");
    for (var j = 0; j < navs.length; j++) {
        navs[j].classList.remove("active");
    }

    var target = document.getElementById(id);
    if (target) {
        target.classList.add("active");
    }

    var activeLink = document.querySelector('.nav-item[data-section="' + id + '"]');
    if (activeLink) {
        activeLink.classList.add("active");
    }

    var navLinks = document.getElementById("navLinks");
    if (navLinks) {
        navLinks.classList.remove("open");
    }

    window.scrollTo(0, 0);

    if (id === "nearby") {
        initMapIfNeeded();
        setTimeout(function() {
            if (supportMap) {
                supportMap.invalidateSize();
            }
        }, 200);
    }
}

document.addEventListener("click", function(e) {
    var nav = e.target.closest(".nav-item, .brand");
    if (nav) {
        e.preventDefault();
        var sec = nav.getAttribute("data-section");
        if (sec) {
            navigateTo(sec);
        }
    }
});

var mBtn = document.getElementById("mobileMenuBtn");
if (mBtn) {
    mBtn.addEventListener("click", function() {
        document.getElementById("navLinks").classList.toggle("open");
    });
}

// ---------------- 2. LOAD AWARENESS NOTIFICATIONS ---------------- //
async function loadNotifications() {
    try {
        var r = await fetch("/api/notifications");
        var items = await r.json();
        var c = document.getElementById("notificationsList");
        if (!c) return;

        c.innerHTML = items.map(function(i) {
            var helpHtml = i.helpline
                ? '<p style="margin-top:0.4rem;"><strong>Helpline:</strong> ' + i.helpline + '</p>'
                : '';
            return '<div class="notif-item">' +
                '<span class="pill">' + i.category + '</span>' +
                '<h4>' + i.title + '</h4>' +
                '<p>' + i.summary + '</p>' +
                helpHtml +
                '</div>';
        }).join("");
    } catch (e) {
        console.error("Notifications error:", e);
    }
}

// ---------------- 3. AI CHATBOT & VOICE ASSISTANT ---------------- //
var chatBox = document.getElementById("chatBox");
var chatForm = document.getElementById("chatForm");
var chatInput = document.getElementById("chatInput");
var chatLang = document.getElementById("chatLanguage");
var voiceBtn = document.getElementById("voiceInputBtn");
var voiceStat = document.getElementById("voiceStatus");
var autoSpeak = document.getElementById("autoSpeakToggle");
var stopSpeak = document.getElementById("stopSpeakBtn");

function appendMsg(text, isUser) {
    if (!chatBox) return;
    var d = document.createElement("div");
    d.className = "msg " + (isUser ? "user-msg" : "bot-msg");
    d.innerHTML = (isUser ? "<strong>You:</strong> " : "<strong>SheGuard AI:</strong> ") + text;
    chatBox.appendChild(d);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function speakText(text, lang) {
    if (!("speechSynthesis" in window) || !autoSpeak || !autoSpeak.checked) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text.replace(/[*#_]/g, ""));
    u.lang = lang === "kn" ? "kn-IN" : "en-IN";
    window.speechSynthesis.speak(u);
}

if (stopSpeak) {
    stopSpeak.addEventListener("click", function() {
        if ("speechSynthesis" in window) {
            window.speechSynthesis.cancel();
        }
    });
}

async function submitChatMessage(msg) {
    var lang = chatLang ? chatLang.value : "en";
    appendMsg(msg, true);
    if (chatInput) chatInput.value = "";

    var ld = document.createElement("div");
    ld.className = "msg bot-msg";
    ld.textContent = lang === "kn" ? "à²‰à²¤à³à²¤à²°à²µà²¨à³à²¨à³ à²¸à²¿à²¦à³à²§à²ªà²¡à²¿à²¸à²²à²¾à²—à³à²¤à³à²¤à²¿à²¦à³†..." : "Thinking...";
    chatBox.appendChild(ld);
    chatBox.scrollTop = chatBox.scrollHeight;

    try {
        var r = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: msg, language: lang })
        });
        var data = await r.json();
        ld.remove();
        appendMsg(data.reply || data.error || "Unable to fetch response.", false);
        if (data.reply) {
            speakText(data.reply, lang);
        }
    } catch (e) {
        ld.remove();
        appendMsg("Network error. Make sure python app.py is running.", false);
    }
}

if (chatForm) {
    chatForm.addEventListener("submit", function(e) {
        e.preventDefault();
        var m = chatInput.value.trim();
        if (m) {
            submitChatMessage(m);
        }
    });
}

function sendQuickPrompt(t) {
    if (t.indexOf("à²•à²¨à³à²¨à²¡") !== -1 && chatLang) {
        chatLang.value = "kn";
    }
    submitChatMessage(t);
}

var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR && voiceBtn) {
    var rec = new SR();
    rec.interimResults = false;

    voiceBtn.addEventListener("click", function() {
        rec.lang = (chatLang && chatLang.value === "kn") ? "kn-IN" : "en-IN";
        if (voiceStat) voiceStat.classList.remove("hidden");
        rec.start();
    });

    rec.onresult = function(e) {
        var tr = e.results[0][0].transcript;
        if (voiceStat) voiceStat.classList.add("hidden");
        if (chatInput) chatInput.value = tr;
        submitChatMessage(tr);
    };

    rec.onerror = function(e) {
        if (voiceStat) voiceStat.classList.add("hidden");
        alert("Voice error (" + e.error + "). Please allow microphone access.");
    };

    rec.onend = function() {
        if (voiceStat) voiceStat.classList.add("hidden");
    };
} else if (voiceBtn) {
    voiceBtn.addEventListener("click", function() {
        alert("Please use Google Chrome or Microsoft Edge for voice input.");
    });
}

// ---------------- 4. EXPLICIT-CONSENT GPS SOS SYSTEM ---------------- //
var sosId = null;
var sosMsg = "";

function updateSos(lat, lng) {
    var q = String.fromCharCode(63);
    var eq = String.fromCharCode(61);
    var amp = String.fromCharCode(38);
    var sl = String.fromCharCode(47);

    var mapUrl = "https://openstreetmap.org" + q + "mlat" + eq + lat + amp + "mlon" + eq + lng + "#map=17/" + lat + "/" + lng;
    sosMsg = "EMERGENCY SOS from SheGuard! I need immediate help. My live location: " + mapUrl;

    document.getElementById("coordsDisplay").innerHTML =
        "<strong>Latitude:</strong> " + lat.toFixed(5) + " | <strong>Longitude:</strong> " + lng.toFixed(5);

    var mapBtn = document.getElementById("openMapLink");
    mapBtn.href = mapUrl;
    mapBtn.onclick = function(e) {
        e.preventDefault();
        window.open(mapUrl, "_blank");
    };

    var waUrl = "https://whatsapp.com"+sl+"send" + q + "text" + eq + encodeURIComponent(sosMsg);
    var waBtn = document.getElementById("whatsappShareBtn");
    waBtn.href = waUrl;
    waBtn.onclick = function(e) {
        e.preventDefault();
        window.open(waUrl, "_blank");
    };

    document.getElementById("smsShareBtn").href = "sms:" + q + "body" + eq + encodeURIComponent(sosMsg);
    document.getElementById("sosStatusBox").innerHTML =
        '<p style="color:#DC2626;"><strong>LIVE SOS ACTIVE:</strong> Location acquired with your permission.</p>';
    document.getElementById("sosShareCard").classList.remove("hidden");
    document.getElementById("stopSosBtn").classList.remove("hidden");
    document.getElementById("liveSosBanner").classList.remove("hidden");
}

function sendDirectWhatsApp(phone) {
    var q = String.fromCharCode(63);
    var eq = String.fromCharCode(61);
    var amp = String.fromCharCode(38);
    var sl = String.fromCharCode(47);

    var cleanPhone = phone.replace(/[^0-9]/g, "");
    if (cleanPhone.length === 10) {
        cleanPhone = "91" + cleanPhone;
    }
    var textToSend = sosMsg || "EMERGENCY ALERT from SheGuard! Please check in with me immediately.";
    var directUrl = "https://whatsapp.com"+sl+"send" + q + "phone" + eq + cleanPhone + amp + "text" + eq + encodeURIComponent(textToSend);
    window.open(directUrl, "_blank");
}

var actBtn = document.getElementById("activateSosBtn");
if (actBtn) {
    actBtn.addEventListener("click", function() {
        if (!("geolocation" in navigator)) {
            alert("Geolocation is not supported in your browser.");
            return;
        }
        document.getElementById("sosStatusBox").innerHTML = "<p>Requesting explicit GPS permission...</p>";
        sosId = navigator.geolocation.watchPosition(
            function(p) {
                updateSos(p.coords.latitude, p.coords.longitude);
            },
            function(e) {
                document.getElementById("sosStatusBox").innerHTML =
                    '<p style="color:#DC2626;">GPS Error: ' + e.message + '</p>';
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    });
}

function stopSos() {
    if (sosId !== null) {
        navigator.geolocation.clearWatch(sosId);
        sosId = null;
    }
    sosMsg = "";
    ["sosShareCard", "stopSosBtn", "liveSosBanner"].forEach(function(id) {
        var el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    });
    document.getElementById("sosStatusBox").innerHTML =
        "<p><strong>Status:</strong> Location sharing stopped. Coordinates cleared.</p>";
}

if (document.getElementById("stopSosBtn")) {
    document.getElementById("stopSosBtn").addEventListener("click", stopSos);
}
if (document.getElementById("bannerStopSosBtn")) {
    document.getElementById("bannerStopSosBtn").addEventListener("click", stopSos);
}
if (document.getElementById("copySosBtn")) {
    document.getElementById("copySosBtn").addEventListener("click", function() {
        if (sosMsg) {
            navigator.clipboard.writeText(sosMsg);
            alert("Emergency alert message and map link copied!");
        }
    });
}

async function loadContacts() {
    try {
        var r = await fetch("/api/contacts");
        var cs = await r.json();
        var l = document.getElementById("contactsList");
        if (!l) return;

        if (!cs.length) {
            l.innerHTML = '<p class="muted-text">No trusted contacts saved yet.</p>';
            return;
        }

        l.innerHTML = cs.map(function(c) {
            var waBtnHtml = c.phone.length >= 10
                ? '<button type="button" class="btn-small" style="background:#16A34A;margin-right:0.4rem;" onclick="sendDirectWhatsApp(\'' + c.phone + '\')">ðŸ’¬ Alert</button>'
                : '';
            return '<div class="contact-item">' +
                '<div><strong>' + c.name + '</strong> (' + c.relation + ')<br><small>ðŸ“ž ' + c.phone + '</small></div>' +
                '<div>' + waBtnHtml + '<button type="button" class="btn-del" onclick="deleteContact(' + c.id + ')">âœ•</button></div>' +
                '</div>';
        }).join("");
    } catch (e) {
        console.error("Contacts error:", e);
    }
}

var cForm = document.getElementById("addContactForm");
if (cForm) {
    cForm.addEventListener("submit", async function(e) {
        e.preventDefault();
        await fetch("/api/contacts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: document.getElementById("contactName").value.trim(),
                phone: document.getElementById("contactPhone").value.trim(),
                relation: document.getElementById("contactRelation").value.trim()
            })
        });
        e.target.reset();
        loadContacts();
    });
}

async function deleteContact(id) {
    await fetch("/api/contacts/" + id, { method: "DELETE" });
    loadContacts();
}

// ---------------- 5. NEARBY SUPPORT CENTRES MAP ---------------- //
var supportMap = null;
var markersLayer = null;
var lastCoords = null;

function initMapIfNeeded() {
    if (supportMap || typeof L === "undefined") return;
    supportMap = L.map("supportMap").setView([12.9716, 77.5946], 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "Â© OpenStreetMap contributors"
    }).addTo(supportMap);
    markersLayer = L.layerGroup().addTo(supportMap);
}

async function fetchNearby(lat, lng) {
    initMapIfNeeded();
    lastCoords = { lat: lat, lng: lng };
    supportMap.setView([lat, lng], 14);
    markersLayer.clearLayers();
    L.marker([lat, lng]).addTo(markersLayer).bindPopup("<strong>You Are Here</strong>").openPopup();

    var f = document.getElementById("facilityFilter").value;
    var am = '["amenity"~"police|hospital|clinic|social_facility|courthouse"]';
    if (f === "police") am = '["amenity"="police"]';
    if (f === "hospital") am = '["amenity"~"hospital|clinic"]';
    if (f === "support") am = '["amenity"~"social_facility|courthouse|community_centre"]';

    var q = "[out:json][timeout:15];(node" + am + "(around:4000," + lat + "," + lng + ");way" + am + "(around:4000," + lat + "," + lng + "););out center 15;";
    document.getElementById("mapStatus").innerHTML = "Searching nearby facilities via OpenStreetMap...";

    try {
        var r = await fetch("https://overpass-api.de", { method: "POST", body: q });
        var d = await r.json();
        var els = d.elements || new Array();
        document.getElementById("mapStatus").innerHTML = "Found <strong>" + els.length + "</strong> support facilities within 4 km.";
        var pl = document.getElementById("placesList");
        pl.innerHTML = "";

        els.forEach(function(el) {
            var pLat = el.lat || (el.center && el.center.lat);
            var pLon = el.lon || (el.center && el.center.lon);
            if (!pLat || !pLon) return;

            var nm = (el.tags && el.tags.name) || "Support Facility";
            var tp = ((el.tags && el.tags.amenity) || "Support").replace("_", " ").toUpperCase();
            var dir = "https://openstreetmap.org" + lat + "%2C" + lng + "%3B" + pLat + "%2C" + pLon;

            L.marker([pLat, pLon]).addTo(markersLayer)
                .bindPopup("<strong>" + nm + "</strong><br>" + tp + '<br><a href="' + dir + '" target="_blank">Get Directions</a>');

            pl.innerHTML += '<div class="place-card">' +
                '<span class="pill">' + tp + '</span>' +
                '<h4>' + nm + '</h4>' +
                '<a href="' + dir + '" target="_blank">ðŸ§­ Open Directions â†’</a>' +
                '</div>';
        });
    } catch (e) {
        document.getElementById("mapStatus").innerHTML = "Could not reach OpenStreetMap Overpass server.";
    }
}

if (document.getElementById("locateMeMapBtn")) {
    document.getElementById("locateMeMapBtn").addEventListener("click", function() {
        navigator.geolocation.getCurrentPosition(
            function(p) {
                fetchNearby(p.coords.latitude, p.coords.longitude);
            },
            function(e) {
                document.getElementById("mapStatus").innerHTML =
                    'GPS Error (' + e.message + '). Click <strong>Demo Location (Bengaluru)</strong>.';
            }
        );
    });
}

if (document.getElementById("demoCityBtn")) {
    document.getElementById("demoCityBtn").addEventListener("click", function() {
        fetchNearby(12.9716, 77.5946);
    });
}

if (document.getElementById("facilityFilter")) {
    document.getElementById("facilityFilter").addEventListener("change", function() {
        if (lastCoords) {
            fetchNearby(lastCoords.lat, lastCoords.lng);
        }
    });
}

// ---------------- 6. LEGAL AWARENESS QUIZ ---------------- //
var quizQs = new Array();
var qIdx = 0;
var qScore = 0;
var qAns = false;

async function loadQuiz() {
    try {
        var r = await fetch("/api/quiz");
        var d = await r.json();
        quizQs = d.questions || new Array();
        renderHistory(d.history || new Array());
        startQuiz();
    } catch (e) {
        console.error("Quiz error:", e);
    }
}

function renderHistory(h) {
    var l = document.getElementById("quizHistoryList");
    if (!l) return;
    l.innerHTML = h.length
        ? h.map(function(x) {
            return "<li><strong>" + x.score + "/" + x.total + "</strong> (" + Math.round((x.score / x.total) * 100) + "%) - <small>" + x.taken_at + "</small></li>";
        }).join("")
        : "<li>No attempts recorded yet.</li>";
}

function startQuiz() {
    qIdx = 0;
    qScore = 0;
    var rb = document.getElementById("restartQuizBtn");
    if (rb) rb.classList.add("hidden");
    renderQ();
}

function renderQ() {
    qAns = false;
    var q = quizQs[qIdx];
    var fb = document.getElementById("quizFeedback");
    var nb = document.getElementById("nextQuestionBtn");
    if (fb) fb.classList.add("hidden");
    if (nb) nb.classList.add("hidden");
    if (!q) return;

    document.getElementById("questionCounter").textContent = "Question " + (qIdx + 1) + " of " + quizQs.length;
    document.getElementById("liveScoreBadge").textContent = "Score: " + qScore;
    document.getElementById("quizContent").innerHTML =
        '<span class="pill">' + q.category + '</span>' +
        '<h3 style="margin:0.5rem 0 1rem;">' + q.question + '</h3>' +
        '<button class="quiz-option" data-opt="A">A) ' + q.option_a + '</button>' +
        '<button class="quiz-option" data-opt="B">B) ' + q.option_b + '</button>' +
        '<button class="quiz-option" data-opt="C">C) ' + q.option_c + '</button>' +
        '<button class="quiz-option" data-opt="D">D) ' + q.option_d + '</button>';

    document.querySelectorAll(".quiz-option").forEach(function(b) {
        b.addEventListener("click", function() {
            if (qAns) return;
            qAns = true;
            var ch = b.getAttribute("data-opt");
            document.querySelectorAll(".quiz-option").forEach(function(x) {
                x.disabled = true;
                if (x.getAttribute("data-opt") === q.correct_option) {
                    x.classList.add("correct");
                }
            });
            if (ch === q.correct_option) {
                qScore++;
                document.getElementById("liveScoreBadge").textContent = "Score: " + qScore;
            } else {
                b.classList.add("wrong");
            }
            fb.innerHTML = "<strong>" + (ch === q.correct_option ? "âœ… Correct!" : "âŒ Incorrect.") + "</strong> " + q.explanation;
            fb.classList.remove("hidden");
            nb.textContent = qIdx + 1 < quizQs.length ? "Next Question â†’" : "Finish & Save Score";
            nb.classList.remove("hidden");
        });
    });
}

if (document.getElementById("nextQuestionBtn")) {
    document.getElementById("nextQuestionBtn").addEventListener("click", async function() {
        qIdx++;
        if (qIdx < quizQs.length) {
            renderQ();
        } else {
            var r = await fetch("/api/quiz/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ score: qScore, total: quizQs.length })
            });
            var d = await r.json();
            if (d.history) {
                renderHistory(d.history);
            }
            document.getElementById("quizContent").innerHTML =
                "<h3>ðŸŽ‰ Quiz Completed!</h3>" +
                "<p style='font-size:1.2rem;margin:0.75rem 0;'>Final Score: <strong>" + qScore + " / " + quizQs.length + "</strong></p>";
            document.getElementById("quizFeedback").classList.add("hidden");
            document.getElementById("nextQuestionBtn").classList.add("hidden");
            document.getElementById("restartQuizBtn").classList.remove("hidden");
        }
    });
}

if (document.getElementById("restartQuizBtn")) {
    document.getElementById("restartQuizBtn").addEventListener("click", startQuiz);
}

// ---------------- INITIALIZE ON PAGE LOAD ---------------- //
document.addEventListener("DOMContentLoaded", function() {
    loadNotifications();
    loadContacts();
    loadQuiz();
});

