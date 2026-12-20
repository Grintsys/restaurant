// The token never reaches this form: the server reads it and talks to Telegram.
frappe.ui.form.on("Restaurant Telegram Settings", {
    refresh(frm) {
        if (!frm.perm?.[0]?.write) return;
        frm.add_custom_button("Detectar mi chat", () => detectChat(frm));
        frm.add_custom_button("Enviar prueba", () => sendTest(frm));
    },
});

function isSaved(frm) {
    if (!frm.is_dirty()) return true;
    frappe.msgprint({ title: "Guarda primero", indicator: "orange", message: "Presiona Guardar y vuelve a intentarlo." });
    return false;
}

async function detectChat(frm) {
    if (!isSaved(frm)) return;
    const { message } = await frm.call({ doc: frm.doc, method: "detect_chats", freeze: true, freeze_message: "Consultando Telegram…" });
    if (!message) return;
    if (!message.chats.length) {
        const bot = frappe.utils.escape_html(message.bot);
        frappe.msgprint({
            title: "Escríbele a tu bot",
            indicator: "blue",
            message: `Abre <a href="https://t.me/${bot}" target="_blank" rel="noopener noreferrer">@${bot}</a> en Telegram,
                toca «Iniciar», escribe «hola» y vuelve a presionar «Detectar mi chat».`,
        });
        return;
    }
    const options = message.chats.map(chat => ({ value: chat.id, label: `${chat.name} (${chat.id})` }));
    frappe.prompt(
        { fieldname: "chat", fieldtype: "Select", label: "¿Quién recibe las alertas?", options, default: options[0].value, reqd: 1 },
        async ({ chat }) => {
            await frm.set_value({ chat_id: chat, chat_name: message.chats.find(row => row.id === chat).name, enabled: 1 });
            await frm.save();
        },
        "Chats encontrados",
        "Usar este chat"
    );
}

async function sendTest(frm) {
    if (!isSaved(frm)) return;
    await frm.call({ doc: frm.doc, method: "send_test", freeze: true, freeze_message: "Enviando…" });
    frappe.show_alert({ message: "Mensaje de prueba enviado. Revisa Telegram.", indicator: "green" });
}
