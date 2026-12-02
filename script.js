const API_URL = "https://script.google.com/macros/s/AKfycbwaHez7pn4vulo_lSoI17GPjXHr8TmzXrNqRIalpME7WQndnNUILk7Fd73IYTwB973Q/exec";

// تحويل النصوص إلى صيغة آمنة للعرض
function safeText(value) {
    const div = document.createElement("div");
    div.textContent = value ?? "";
    return div.innerHTML;
}

// إرسال طلب جديد
const form = document.querySelector(".request-form");

if (form && form.tagName === "FORM") {
    form.addEventListener("submit", async function(event) {
        event.preventDefault();

        const requestNumber = "KH-2026-" + Date.now().toString().slice(-6);

        const request = {
            number: requestNumber,
            name: document.getElementById("fullName").value,
            phone: document.getElementById("phone").value,
            type: document.getElementById("requestType").value,
            description: document.getElementById("description").value,
            status: "جديد"
        };

        try {
            await fetch(API_URL, {
                method: "POST",
                mode: "no-cors",
                headers: {
                    "Content-Type": "text/plain;charset=utf-8"
                },
                body: JSON.stringify(request)
            });

            const requests = JSON.parse(localStorage.getItem("requests")) || [];
            requests.push(request);
            localStorage.setItem("requests", JSON.stringify(requests));

            form.innerHTML = `
                <h2>تم إرسال طلبك</h2>
                <p>رقم طلبك المرجعي:</p>
                <h2>${requestNumber}</h2>
                <p>احتفظ بهذا الرقم لمتابعة طلبك.</p>
            `;

        } catch (error) {
            alert("تعذر إرسال الطلب، حاولي مرة أخرى.");
        }
    });
}

// تنفيذ طلب بحث باستخدام JSONP
function jsonpRequest(parameters, callback) {
    const script = document.createElement("script");
    const callbackName = "requestCallback_" + Date.now();

    window[callbackName] = function(data) {
        callback(data);
        script.remove();
        delete window[callbackName];
    };

    const query = new URLSearchParams({
        ...parameters,
        callback: callbackName
    });

    script.src = API_URL + "?" + query.toString();

    script.onerror = function() {
        script.remove();
        delete window[callbackName];
        callback({ success: false });
    };

    document.body.appendChild(script);
}

// متابعة طلب برقم الطلب
function trackRequest() {
    const number = document.getElementById("requestNumber").value.trim();
    const result = document.getElementById("result");

    if (!number) {
        result.innerHTML = "<p>الرجاء إدخال رقم الطلب.</p>";
        return;
    }

    result.innerHTML = "<p>جاري البحث عن طلبك...</p>";

    jsonpRequest({ number: number }, function(data) {
        if (data.success) {
            result.innerHTML = `
                <h3>تم العثور على طلبك</h3>
                <p>رقم الطلب: ${safeText(data.number)}</p>
                <p>نوع الطلب: ${safeText(data.type)}</p>
                <p>حالة الطلب: ${safeText(data.status)}</p>
            `;
        } else {
            result.innerHTML = "<p>لم يتم العثور على طلب بهذا الرقم.</p>";
        }
    });
}

// عرض جميع الطلبات في لوحة الإدارة
function showAdminRequests() {
    const container = document.getElementById("adminRequests");

    if (!container) return;

    container.innerHTML = "<p>جاري تحميل الطلبات...</p>";

    jsonpRequest({ action: "all" }, function(data) {
        if (!data.success) {
            container.innerHTML = "<p>تعذر تحميل الطلبات.</p>";
            return;
        }

        const requests = data.requests || [];

        document.getElementById("totalRequests").textContent = requests.length;

        document.getElementById("newRequests").textContent =
            requests.filter(r => r.status === "جديد").length;

        document.getElementById("processingRequests").textContent =
            requests.filter(r => r.status === "قيد المعالجة").length;

        document.getElementById("completedRequests").textContent =
            requests.filter(r => r.status === "مكتمل").length;

        if (requests.length === 0) {
            container.innerHTML = "<p>لا توجد طلبات مسجلة حتى الآن.</p>";
            return;
        }

        container.innerHTML = requests.map(request => `
            <div style="background:#f5f8fa; padding:15px; margin:15px 0; border-radius:10px;">
                <h3>طلب رقم: ${safeText(request.number)}</h3>
                <p>اسم مقدم الطلب: ${safeText(request.name)}</p>
                <p>نوع الطلب: ${safeText(request.type)}</p>
                <p>رقم التواصل: ${safeText(request.phone)}</p>
                <p>وصف الطلب: ${safeText(request.description)}</p>

                <label>حالة الطلب:</label>
                <select onchange="changeRequestStatus('${safeText(request.number)}', this.value)">
                    <option value="جديد" ${request.status === "جديد" ? "selected" : ""}>جديد</option>
                    <option value="قيد المعالجة" ${request.status === "قيد المعالجة" ? "selected" : ""}>قيد المعالجة</option>
                    <option value="مكتمل" ${request.status === "مكتمل" ? "selected" : ""}>مكتمل</option>
                </select>
            </div>
        `).join("");
    });
}

// تغيير حالة الطلب في Google Sheets
async function changeRequestStatus(number, newStatus) {
    try {
        await fetch(API_URL, {
            method: "POST",
            mode: "no-cors",
            headers: {
                "Content-Type": "text/plain;charset=utf-8"
            },
            body: JSON.stringify({
                action: "updateStatus",
                number: number,
                status: newStatus
            })
        });

        showAdminRequests();

    } catch (error) {
        alert("تعذر تحديث حالة الطلب.");
    }
}

// تحميل الطلبات عند فتح لوحة الإدارة
if (document.getElementById("adminRequests")) {
    showAdminRequests();
}