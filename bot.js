const { Telegraf, Markup } = require('telegraf');
const fs = require('fs');

const bot = new Telegraf('YOUR_BOT_TOKEN_HERE');
const DATA_FILE = './bot_data.json';

// Initialize data storage
let data = { admins: [], requests: {} };
if (fs.existsSync(DATA_FILE)) {
    data = JSON.parse(fs.readFileSync(DATA_FILE));
}

const saveData = () => fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

// --- Admin Registration ---
bot.command('music-admin_hpssayako', (ctx) => {
    const userId = ctx.from.id;
    if (!data.admins.includes(userId)) {
        data.admins.push(userId);
        saveData();
        return ctx.reply("✅ You have been registered as an Admin!");
    }
    ctx.reply("You are already an admin.");
});

// --- Start Command ---
bot.start((ctx) => {
    ctx.reply('Welcome! Choose a category for your song request:', 
        Markup.inlineKeyboard([
            [Markup.button.callback('အက (Dance)', 'cat_dance')],
            [Markup.button.callback('အဆို (Song)', 'cat_vocal')]
        ])
    );
});

// --- Handling Button Clicks ---
bot.action(/cat_(.+)/, (ctx) => {
    const category = ctx.match[1] === 'dance' ? 'အက' : 'အဆို';
    const userId = ctx.from.id;
    const now = Date.now();
    const ONE_WEEK = 7 * 24 * 60 * 60 * 1000;

    // Check Weekly Limit
    if (data.requests[userId] && (now - data.requests[userId].timestamp < ONE_WEEK)) {
        const nextDate = new Date(data.requests[userId].timestamp + ONE_WEEK);
        return ctx.answerCbQuery(`❌ You can only request once a week. Try again after ${nextDate.toLocaleDateString()}.`, { show_alert: true });
    }

    ctx.answerCbQuery();
    ctx.reply(`You chose ${category}. Please type the **Song Name** now:`);
    
    // Set a temporary state to catch the next message
    data.requests[userId] = { stage: 'AWAITING_NAME', category: category };
});

// --- Handling Song Name Input ---
bot.on('text', (ctx) => {
    const userId = ctx.from.id;
    const userState = data.requests[userId];

    // Ignore if not in the middle of a request or if it's an admin command
    if (!userState || userState.stage !== 'AWAITING_NAME') return;

    const songName = ctx.message.text;

    // Update user data with timestamp
    data.requests[userId] = {
        timestamp: Date.now(),
        song: songName,
        category: userState.category,
        username: ctx.from.username || ctx.from.first_name
    };
    saveData();

    ctx.reply(`✅ Thank you! Your request for "${songName}" has been sent to the admins.`);

    // --- Notify Admins ---
    const adminMessage = `🎵 **New Song Request!**\n\n👤 User: ${data.requests[userId].username}\n📂 Type: ${userState.category}\n🎶 Song: ${songName}`;
    
    data.admins.forEach(adminId => {
        bot.telegram.sendMessage(adminId, adminMessage).catch(err => console.log(`Admin ${adminId} blocked the bot.`));
    });
});

bot.launch();
console.log("Bot is running...");
