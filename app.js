require('dotenv').config();

const { Telegraf, Markup } = require('telegraf');

const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');
const ethProvider = new ethers.JsonRpcProvider(
    process.env.ETH_RPC_URL || 'https://ethereum-rpc.publicnode.com'
);
const robinhoodProvider = new ethers.JsonRpcProvider(
    'https://rpc.mainnet.chain.robinhood.com'
);
const bnbProvider = new ethers.JsonRpcProvider(
    'https://bsc-dataseed.bnbchain.org'
);
const solanaConnection = new (require('@solana/web3.js').Connection)(
    process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
    'confirmed'
);
const sepoliaProvider = new ethers.JsonRpcProvider(
    process.env.SEPOLIA_RPC_URL
);
async function verifyEthereumTransaction(order, hash) {
    
    if (order.crypto !== 'ETH') {
        return {
            verified: false,
            reason: 'Unsupported network'
        };
    }

    if (!ethers.isHexString(hash, 32)) {
        return {
            verified: false,
            reason: 'Invalid transaction hash'
        };
    }

    const network = await ethProvider.getNetwork();

    if (network.chainId !== 1n) {
        return {
            verified: false,
            reason: 'Wrong blockchain network'
        };
    }

    const tx = await ethProvider.getTransaction(hash);

    if (!tx) {
        return {
            verified: false,
            reason: 'Transaction not found'
        };
    }

    if (tx.chainId !== 1n) {
        return {
            verified: false,
            reason: 'Transaction is not on Ethereum Mainnet'
        };
    }

    if (!tx.to || tx.to.toLowerCase() !== order.walletAddress.toLowerCase())  {
        return {
            verified: false,
            reason: 'Recipient wallet does not match'
        };
    }

    const expectedAmount = ethers.parseEther(
        String(order.ethQuantity)
    );

    if (tx.value < expectedAmount) {
        return {
            verified: false,
            reason: 'Insufficient ETH amount'
        };
    }

    const receipt = await ethProvider.getTransactionReceipt(hash);

    if (!receipt) {
        return {
            verified: false,
            reason: 'Transaction is still pending'
        };
    }

    if (receipt.status !== 1) {
        return {
            verified: false,
            reason: 'Transaction failed on the blockchain'
        };
    }

    const currentBlock = await ethProvider.getBlockNumber();
    const confirmations = currentBlock - receipt.blockNumber + 1;

    if (confirmations < 2) {
        return {
            verified: false,
            reason: 'Waiting for blockchain confirmations'
        };
    }

    return {
        verified: true,
        confirmations
    };
}
async function verifyRobinhoodTransaction(order, hash) {
    if (order.crypto !== 'ROBINHOOD_ETH') {
        return {
            verified: false,
            reason: 'Unsupported network'
        };
    }

    if (!ethers.isHexString(hash, 32)) {
        return {
            verified: false,
            reason: 'Invalid transaction hash'
        };
    }

    const network = await robinhoodProvider.getNetwork();

    if (network.chainId !== 4663n) {
        return {
            verified: false,
            reason: 'Wrong blockchain network'
        };
    }

    const tx = await robinhoodProvider.getTransaction(hash);

    if (!tx) {
        return {
            verified: false,
            reason: 'Transaction not found'
        };
    }

    if (tx.chainId !== 4663n) {
        return {
            verified: false,
            reason: 'Transaction is not on Robinhood Chain'
        };
    }

    if (!tx.to ||
        tx.to.toLowerCase() !== order.walletAddress.toLowerCase()) {
        return {
            verified: false,
            reason: 'Recipient wallet does not match'
        };
    }

    const expectedAmount = ethers.parseEther(
        String(order.ethQuantity)
    );

    if (tx.value < expectedAmount) {
        return {
            verified: false,
            reason: 'Insufficient ETH amount'
        };
    }

    const receipt = await robinhoodProvider.getTransactionReceipt(hash);

    if (!receipt) {
        return {
            verified: false,
            reason: 'Transaction is still pending'
        };
    }

    if (receipt.status !== 1) {
        return {
            verified: false,
            reason: 'Transaction failed on the blockchain'
        };
    }

    const currentBlock = await robinhoodProvider.getBlockNumber();
    const confirmations = currentBlock - receipt.blockNumber + 1;

    if (confirmations < 2) {
        return {
            verified: false,
            reason: 'Waiting for blockchain confirmations'
        };
    }

    return {
        verified: true,
        confirmations
    };
}

async function verifyBnbTransaction(order, hash) {
    if (order.crypto !== 'BNB') {
        return {
            verified: false,
            reason: 'Unsupported network'
        };
    }

    if (!ethers.isHexString(hash, 32)) {
        return {
            verified: false,
            reason: 'Invalid transaction hash'
        };
    }

    const tx = await bnbProvider.getTransaction(hash);

    if (!tx) {
        return {
            verified: false,
            reason: 'Transaction not found'
        };
    }

    const network = await bnbProvider.getNetwork();

    if (network.chainId !== 56n) {
        return {
            verified: false,
            reason: 'Transaction is not on BNB Chain'
        };
    }

    if (!tx.to || tx.to.toLowerCase() !== String(order.walletAddress).toLowerCase())  {
        return {
            verified: false,
            reason: 'Recipient wallet does not match'
        };
    }

    const expectedAmount = ethers.parseEther(
        String(order.bnbQuantity)
    );

    if (tx.value < expectedAmount) {
        return {
            verified: false,
            reason: 'Insufficient BNB amount'
        };
    }

    const receipt = await bnbProvider.getTransactionReceipt(hash);

    if (!receipt) {
        return {
            verified: false,
            reason: 'Transaction is still pending'
        };
    }

    if (receipt.status !== 1) {
        return {
            verified: false,
            reason: 'Transaction failed on the blockchain'
        };
    }

    const currentBlock = await bnbProvider.getBlockNumber();
    const confirmations = currentBlock - receipt.blockNumber + 1;

    if (confirmations < 2) {
        return {
            verified: false,
            reason: 'Waiting for blockchain confirmations'
        };
    }

    return {
        verified: true,
        confirmations
    };
}
async function verifySolanaTransaction(order, hash) {
    try {
        if (order.crypto !== 'SOL') {
            return {
                verified: false,
                reason: 'Unsupported network'
            };
        }

        if (!order.solQuantity || !order.walletAddress) {
            return {
                verified: false,
                reason: 'Missing order amount or wallet address'
            };
        }

        const expectedAmount = BigInt(
            Math.ceil(Number(order.solQuantity) * 1_000_000_000)
        );

        if (expectedAmount <= 0n) {
            return {
                verified: false,
                reason: 'Invalid SOL amount'
            };
        }

        const tx = await solanaConnection.getParsedTransaction(
            hash,
            {
                commitment: 'confirmed',
                maxSupportedTransactionVersion: 0
            }
        );

        if (!tx) {
            return {
                verified: false,
                reason: 'Transaction not found or not confirmed yet'
            };
        }

        if (tx.meta?.err) {
            return {
                verified: false,
                reason: 'Transaction failed on Solana'
            };
        }

        const instructions = [
            ...tx.transaction.message.instructions,
            ...(tx.meta.innerInstructions || []).flatMap(
                group => group.instructions
            )
        ];

        let receivedLamports = 0n;

        for (const instruction of instructions) {
            if (
                instruction.program === 'system' &&
                instruction.parsed?.type === 'transfer'
            ) {
                const info = instruction.parsed.info;

                if (info.destination === order.walletAddress) {
                    receivedLamports += BigInt(info.lamports);
                }
            }
        }

        if (receivedLamports < expectedAmount) {
            return {
                verified: false,
                reason: 'Insufficient SOL amount'
            };
        }

        const status = await solanaConnection.getSignatureStatuses(
            [hash],
            { searchTransactionHistory: true }
        );

        const confirmation = status.value[0];

        if (
            !confirmation ||
            !['confirmed', 'finalized'].includes(
                confirmation.confirmationStatus
            )
        ) {
            return {
                verified: false,
                reason: 'Waiting for Solana confirmation'
            };
        }

        return {
            verified: true,
            confirmations: confirmation.confirmationStatus
        };

    } catch (error) {
        console.error('Solana verification error:', error);

        return {
            verified: false,
            reason: 'Unable to verify Solana transaction right now'
        };
    }
}
const bot = new Telegraf(process.env.BOT_TOKEN);

const ADMIN_ID = String(process.env.ADMIN_ID);
let exchangeRate = Number(process.env.EXCHANGE_RATE) || 1550;

const PAYMENT_BANK = process.env.PAYMENT_BANK;
const PAYMENT_ACCOUNT_NAME = process.env.PAYMENT_ACCOUNT_NAME;
const PAYMENT_ACCOUNT_NUMBER = process.env.PAYMENT_ACCOUNT_NUMBER;

const ORDERS_FILE = path.join(__dirname, 'orders.json');

if (
    !process.env.BOT_TOKEN ||
    !process.env.ADMIN_ID ||
    !PAYMENT_BANK ||
    !PAYMENT_ACCOUNT_NAME ||
    !PAYMENT_ACCOUNT_NUMBER
) {
    throw new Error('Check your required settings in the .env file.');
}

// Load saved orders
function loadOrders() {
    try {
        if (!fs.existsSync(ORDERS_FILE)) {
            fs.writeFileSync(ORDERS_FILE, '{}');
        }

        return JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
    } catch (error) {
        console.error('Could not load orders.json:', error.message);
        throw error;
    }
}

let orders = loadOrders();

const customerSelections = new Map();
const pendingCompletion = new Map();

function saveOrders() {
    const temporaryFile = ORDERS_FILE + '.tmp';

    fs.writeFileSync(
        temporaryFile,
        JSON.stringify(orders, null, 2),
        'utf8'
    );

    fs.renameSync(temporaryFile, ORDERS_FILE);
}
async function getBnbQuote(usdAmount) {
    const response = await fetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd'
    );

    if (!response.ok) {
        throw new Error('Unable to fetch live BNB price.');
    }

    const data = await response.json();

    const bnbPriceUsd = Number(data.binancecoin.usd);

    if (!Number.isFinite(bnbPriceUsd) || bnbPriceUsd <= 0) {
        throw new Error('Invalid BNB market price.');
    }

    const bnbQuantity = usdAmount / bnbPriceUsd;

    return {
        bnbPriceUsd,
        bnbQuantity: bnbQuantity.toFixed(8)
    };
}

// Get live ETH price and calculate quantity
async function getEthQuote(usdAmount) {
    const response = await fetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd'
    );

    if (!response.ok) {
        throw new Error('Unable to fetch live ETH price.');
    }

    const data = await response.json();

    const ethPriceUsd = Number(data.ethereum.usd);

    if (!Number.isFinite(ethPriceUsd) || ethPriceUsd <= 0) {
        throw new Error('Invalid ETH market price.');
    }

    const ethQuantity = usdAmount / ethPriceUsd;

    return {
        ethPriceUsd,
        ethQuantity: ethQuantity.toFixed(8)
    };
}

// Get live SOL price and calculate quantity
async function getSolQuote(usdAmount) {
    const response = await fetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd'
    );

    if (!response.ok) {
        throw new Error('Unable to fetch live SOL price.');
    }

    const data = await response.json();

    const solPriceUsd = Number(data.solana.usd);

    if (!Number.isFinite(solPriceUsd) || solPriceUsd <= 0) {
        throw new Error('Invalid SOL market price.');
    }

    const solQuantity = usdAmount / solPriceUsd;

    return {
        solPriceUsd,
        solQuantity: solQuantity.toFixed(8)
    };
} 
function isAdmin(ctx) {
    return String(ctx.from?.id) === ADMIN_ID;
}

function formatNaira(amount) {
    return '₦' + Number(amount).toLocaleString('en-NG');
}

// Generate a unique order reference
function createOrderReference() {
    let reference;

    do {
        reference = 'GP' + Date.now().toString().slice(-8);
    } while (orders[reference]);

    return reference;
}

// Welcome
bot.start((ctx) => {
    ctx.reply(
        'Welcome to Gas Plug! 🚀\n\n' +
        'Buy small amounts of crypto easily.\n\n' +
        'Choose a cryptocurrency:',
        Markup.keyboard([
            ['Ethereum (ETH)'],
            ['BNB'],
            ['Solana (SOL)'],
            ['ETH (Robinhood Chain)']
        ]).resize()
    );
});

// Admin changes exchange rate
bot.command('setrate', (ctx) => {
    if (!isAdmin(ctx)) {
        return ctx.reply('Only the administrator can change the exchange rate.');
    }

    const newRate = Number(ctx.message.text.split(/\s+/)[1]);

    if (!Number.isFinite(newRate) || newRate <= 0) {
        return ctx.reply('Use this format: /setrate 1600');
    }

    exchangeRate = newRate;

    ctx.reply(
        `Exchange rate updated! ✅\n\n$1 = ${formatNaira(exchangeRate)}`
    );
});

bot.command('rate', (ctx) => {
    ctx.reply(`Current exchange rate: $1 = ${formatNaira(exchangeRate)}`);
});

// Admin can list orders
bot.command('orders', (ctx) => {
    if (!isAdmin(ctx)) {
        return ctx.reply('This command is for the administrator only.');
    }

    const pending = Object.values(orders)
        .filter(order => !['completed', 'rejected'].includes(order.status));

    if (pending.length === 0) {
        return ctx.reply('There are no active orders right now.');
    }

    const summary = pending.map(order =>
        `${order.reference} | ${order.crypto} | $${order.amount} | ` +
        `${formatNaira(order.nairaAmount)} | ${order.status}`
    ).join('\n');

    ctx.reply('📋 ACTIVE ORDERS\n\n' + summary);
});

// Admin command to view one specific order
bot.command('order', (ctx) => {
    if (!isAdmin(ctx)) {
        return ctx.reply('⛔ Admin access only.');
    }

    const reference = ctx.message.text.split(/\s+/)[1];

    if (!reference) {
        return ctx.reply('Use this format: /order GPXXXXXXXX');
    }

    const order = orders[reference];

    if (!order) {
        return ctx.reply('❌ Order not found.');
    }

    ctx.reply(
        `📋 ORDER DETAILS\n\n` +
        `Reference: ${order.reference}\n` +
        `Customer: ${order.firstName}\n` +
        `Telegram ID: ${order.userId}\n` +
        `Crypto: ${order.crypto}\n` +
        `Network: ${order.network || 'Unknown'}\n` +
        `Amount: $${order.amount}\n` +
        `Payment: ${order.status}\n` +
        `Wallet: ${order.walletAddress || 'Not submitted'}\n` +
        `Transaction hash: ${order.transactionHash || 'Not available'}`
    );
});

// Customers check their order status
bot.command('status', (ctx) => {
    const reference = ctx.message.text.split(/\s+/)[1];

    if (!reference) {
        return ctx.reply(
            'Please provide your order reference.\n\nExample: /status GP123456'
        );
    }

    const order = orders[reference];

    if (!order || String(order.userId) !== String(ctx.from.id)) {
        return ctx.reply('Order not found. Please check your order reference.');
    }

    const statusMessages = {
        pending_payment: '🟡 Awaiting payment',
        payment_confirmed: '🔵 Payment confirmed',
        wallet_received: '🟠 Wallet address received',
        completed: '🟢 Completed',
        rejected: '🔴 Rejected'
    };

    ctx.reply(
        `📦 ORDER STATUS\n\n` +
        `Reference: ${order.reference}\n` +
        `Crypto: ${order.crypto}\n` +
        `Amount: $${order.amount}\n` +
        `Status: ${statusMessages[order.status] || order.status}`
    );
});

// Customer selects crypto
bot.hears(
    [
        'Ethereum (ETH)',
        'BNB',
        'Solana (SOL)',
        'ETH (Robinhood Chain)'
    ],
    (ctx) => {customerSelections.set(
    ctx.from.id,
    ctx.message.text === 'Solana (SOL)'
    ? 'SOL'
    : ctx.message.text === 'ETH (Robinhood Chain)'
    ? 'ROBINHOOD_ETH'
    : ctx.message.text === 'Ethereum (ETH)'
    ? 'ETH'
    : ctx.message.text
);
        ctx.reply(
            'How much crypto would you like to buy?',
            Markup.inlineKeyboard([
                [Markup.button.callback('$1', 'amount_1')],
                [Markup.button.callback('$2', 'amount_2')],
                [Markup.button.callback('$3', 'amount_3')],
                [Markup.button.callback('$4', 'amount_4')],
                [Markup.button.callback('$5', 'amount_5')]
            ])
        );
    }
);

// Customer selects amount; create and save order
bot.action(/^amount_([1-5])$/, async (ctx) => {
    await ctx.answerCbQuery();

    const amount = Number(ctx.match[1]);

    // Get the most recent cryptocurrency selection from the message
    // stored for this customer.
    const crypto = customerSelections.get(ctx.from.id);

    if (!crypto) {
        return ctx.reply('Please choose a cryptocurrency first by sending /start.');
    }

    const reference = createOrderReference();

    let bnbQuote = null;
    let ethQuote = null;
    let solQuote = null;

if (crypto === 'BNB') {
    try {
        bnbQuote = await getBnbQuote(amount);
    } catch (error) {
        console.error('BNB price error:', error.message);

        return ctx.reply(
            'Unable to retrieve the live BNB price right now. Please try again shortly.'
        );
    }
}
if (crypto === 'ETH' || crypto === 'ROBINHOOD_ETH') {
    try {
        ethQuote = await getEthQuote(amount);
    } catch (error) {
        console.error('ETH price error:', error.message);

        return ctx.reply(
            'Unable to retrieve the live ETH price right now. Please try again.'
        );
    }
}
if (crypto === 'SOL') {
    try {
        solQuote = await getSolQuote(amount);
    } catch (error) {
        console.error('SOL price error:', error.message);

        return ctx.reply(
            'Unable to retrieve the live SOL price right now. Please try again.'
        );
    }
}
    const order = {
        reference,
        userId: ctx.from.id,
        firstName: ctx.from.first_name || 'Customer',
        crypto,
        amount,

        
network:
    crypto === 'ROBINHOOD_ETH' ? 'Robinhood Chain' :
    crypto === 'ETH' ? 'Ethereum Mainnet' :
    crypto === 'BNB' ? 'BNB Chain' :
    crypto === 'SOL' ? 'Solana' :
    'Unknown',
        exchangeRate,
        bnbPriceUsd: bnbQuote ? bnbQuote.bnbPriceUsd : null,
bnbQuantity: bnbQuote ? bnbQuote.bnbQuantity : null,
ethPriceUsd: ethQuote ? ethQuote.ethPriceUsd : null,
ethQuantity: ethQuote ? ethQuote.ethQuantity : null,
solPriceUsd: solQuote ? solQuote.solPriceUsd : null,
solQuantity: solQuote ? solQuote.solQuantity : null,
        nairaAmount: amount * exchangeRate,
        status: 'awaiting_payment',
        createdAt: new Date().toISOString(),
        walletAddress: null
    };

    orders[reference] = order;
    saveOrders()

    await ctx.reply(
        `🧾 GAS PLUG ORDER\n\n` +
        `Order reference: ${reference}\n` +
        `Crypto: ${crypto}\n` +
        `Amount: $${amount}\n` +
        (bnbQuote ? `BNB price: $${bnbQuote.bnbPriceUsd.toFixed(2)}\n` +
`BNB quantity: ${bnbQuote.bnbQuantity} BNB\n` : '') +
(ethQuote ? `${crypto === 'ROBINHOOD_ETH' ? 'Robinhood Chain ETH' : 'Ethereum ETH'} price: $${ethQuote.ethPriceUsd.toFixed(2)}\n` +
`${crypto === 'ROBINHOOD_ETH' ? 'Robinhood Chain ETH' : 'Ethereum ETH'} quantity: ${ethQuote.ethQuantity} ETH\n` : '') +

(solQuote ? `SOL price: $${solQuote.solPriceUsd.toFixed(2)}\n` +
    `SOL quantity: ${solQuote.solQuantity} SOL\n` : '') +
        `Exchange rate: $1 = ${formatNaira(exchangeRate)}\n` +
        `Amount to pay: ${formatNaira(order.nairaAmount)}\n\n` +
        `🏦 Bank: ${PAYMENT_BANK}\n` +
        `👤 Account name: ${PAYMENT_ACCOUNT_NAME}\n` +
        `🔢 Account number: ${PAYMENT_ACCOUNT_NUMBER}\n\n` +
        `After transferring, tap I've Paid. Your payment will be verified manually.`,
        Markup.inlineKeyboard([
            [Markup.button.callback(`I've Paid ✅`, `paid_${reference}`)]
        ])
    );
});

// Customer reports payment
bot.action(/^paid_(GP\d+)$/, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});

    const order = orders[ctx.match[1]];

    if (!order || order.userId !== ctx.from.id) {
        return ctx.reply('Order not found.');
    }

    if (order.status !== 'awaiting_payment') {
        return ctx.reply('This order has already been submitted or processed.');
    }

   order.status = 'awaiting_receipt';
saveOrders();

await ctx.reply(
    `Please upload your payment receipt for order ${order.reference}.\n\n` +
    `You can send a screenshot or PDF document.\n\n` +
    `Your payment will still be verified manually.`
);

    await bot.telegram.sendMessage(
        ADMIN_ID,
        `🔔 PAYMENT REPORTED\n\n` +
        `Order: ${order.reference}\n` +
        `Customer: ${order.firstName}\n` +
        `Telegram ID: ${order.userId}\n` +
        `Crypto: ${order.crypto}\n` +
        `Network: ${order.network}\n` +
        `Amount: $${order.amount}\n` +
        `Expected payment: ${formatNaira(order.nairaAmount)}\n\n` +
        `Check your bank account before deciding.`,
        Markup.inlineKeyboard([
            [Markup.button.callback('✅ Confirm Payment', `approve_${order.reference}`)],
            [Markup.button.callback('❌ Reject Payment', `reject_${order.reference}`)]
        ])
    );
});

// Customer uploads payment receipt
bot.on(['photo', 'document'], async (ctx) => {
    const order = Object.values(orders)
        .filter(o =>
            o.userId === ctx.from.id &&
            o.status === 'awaiting_receipt'
        )
        .sort((a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
        )[0];

    if (!order) return;

    let fileId;
    let receiptType;

    if (ctx.message.photo) {
        fileId = ctx.message.photo[
            ctx.message.photo.length - 1
        ].file_id;
        receiptType = 'photo';
    } else if (ctx.message.document) {
        const doc = ctx.message.document;

        if (doc.mime_type !== 'application/pdf') {
            return ctx.reply('Please upload your receipt as an image or PDF.');
        }

        fileId = doc.file_id;
        receiptType = 'document';
    }

    order.receiptFileId = fileId;
    order.receiptType = receiptType;
    order.receiptSubmittedAt = new Date().toISOString();
    order.status = 'payment_reported';

    saveOrders();

    const caption =
        `🧾 PAYMENT RECEIPT RECEIVED\n\n` +
        `Order: ${order.reference}\n` +
        `Customer: ${order.firstName}\n` +
        `Telegram ID: ${order.userId}\n` +
        `Crypto: ${order.crypto}\n` +
        `Expected payment: ${formatNaira(order.nairaAmount)}\n\n` +
        `Check your bank account before approving.`;

    const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback(
            '✅ Confirm Payment',
            `approve_${order.reference}`
        )],
        [Markup.button.callback(
            '❌ Reject Payment',
            `reject_${order.reference}`
        )]
    ]);

    if (receiptType === 'photo') {
        await ctx.telegram.sendPhoto(
            ADMIN_ID,
            fileId,
            {
                caption,
                reply_markup: keyboard.reply_markup
            }
        );
    } else {
        await ctx.telegram.sendDocument(
            ADMIN_ID,
            fileId,
            {
                caption,
                reply_markup: keyboard.reply_markup
            }
        );
    }

    await ctx.reply(
        `✅ Receipt received for order ${order.reference}.\n\n` +
        `Your payment is awaiting manual verification.`
    );
});

// Admin confirms payment
bot.action(/^approve_(GP\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) {
        return ctx.answerCbQuery('Not authorized.', { show_alert: true });
    }

    const order = orders[ctx.match[1]];

    if (!order || order.status !== 'payment_reported') {
        return ctx.answerCbQuery('This order is no longer awaiting approval.', {
            show_alert: true
        });
    }

    order.status = 'payment_confirmed';
    saveOrders();

    await ctx.answerCbQuery('Payment marked as confirmed.');

    await ctx.editMessageReplyMarkup({ inline_keyboard: [] });

    await bot.telegram.sendMessage(
        order.userId,
        `✅ Payment confirmed for order ${order.reference}!\n\n` +
        `Please send your ${order.crypto} wallet address. Make sure it supports the correct network.`
    );

    await ctx.reply(
        `Order ${order.reference} marked as payment confirmed. The customer has been asked for their wallet address.`
    );
});

// Admin rejects reported payment
bot.action(/^reject_(GP\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) {
        return ctx.answerCbQuery('Not authorized.', { show_alert: true });
    }

    const order = orders[ctx.match[1]];

    if (!order || order.status !== 'payment_reported') {
        return ctx.answerCbQuery('This order is no longer awaiting review.', {
            show_alert: true
        });
    }

    order.status = 'rejected';
    saveOrders();

    await ctx.answerCbQuery('Order rejected.');

    await ctx.editMessageReplyMarkup({ inline_keyboard: [] });

    await bot.telegram.sendMessage(
        order.userId,
        `Your payment for order ${order.reference} could not be confirmed.\n\n` +
        'Please check your transfer details and contact the administrator if you believe you paid.'
    );

    await ctx.reply(`Order ${order.reference} was rejected.`);
});

// Customer submits wallet address after payment confirmation
bot.on('text', async (ctx, next) => {
    const text = ctx.message.text;

    if (text.startsWith('/')) {
        return next();
    }
if (/^[1-9A-HJ-NP-Za-km-z]{87,88}$/.test(text.trim())) {
    return next();
}




    const order = Object.values(orders)
    .filter(item =>
        item.userId === ctx.from.id &&
        item.status === 'payment_confirmed'
    )
    .sort((a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt)
    )[0];

    if (!order) {
        return next();
    }


    const walletAddress = text.trim();
    // Allow transaction hashes to pass to the next handler
if (/^0x[a-fA-F0-9]{64}$/.test(walletAddress)) {
    return next();
}
    if (/^[1-9A-HJ-NP-Za-km-z]{87,88}$/.test(walletAddress)) return next();

const isEvmAddress = /^0x[a-fA-F0-9]{40}$/.test(walletAddress);

const isSolanaAddress = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(walletAddress);
console.log('WALLET CHECK:', {
    crypto: order.crypto,
    solanaValid: isSolanaAddress,
    addressLength: walletAddress.length
});
if (
    (['ETH', 'BNB', 'ROBINHOOD_ETH'].includes(order.crypto) && !isEvmAddress) ||
    (order.crypto === 'SOL' && !isSolanaAddress)
) {
    return ctx.reply(
        '❌ Invalid wallet address format. Please check your address and submit it again.'
    );
}

order.walletAddress = walletAddress;
    order.status = 'wallet_received';
    order.walletSubmittedAt = new Date().toISOString();

    saveOrders();
    await bot.telegram.sendMessage(
    ADMIN_ID,
    `📥 NEW WALLET ADDRESS RECEIVED\n\n` +
    `Order: ${order.reference}\n` +
    `Customer: ${order.firstName}\n` +
    `Crypto: ${order.crypto}\n` +
    `Network: ${order.network}\n` +
    `Amount: $${order.amount}\n` +
    `Wallet address: ${order.walletAddress}`
);

    await ctx.reply(
        `Wallet address received for order ${order.reference}. ✅\n\n` +
        'Your order is awaiting manual processing.'
    );

    await bot.telegram.sendMessage(
    ADMIN_ID,
    `👛 WALLET ADDRESS RECEIVED\n\n` +
    `Order: ${order.reference}\n` +
    `Customer: ${order.firstName}\n` +
    `Crypto: ${order.crypto}\n` +
    `Amount: $${order.amount}\n` +
    `Wallet address: ${order.walletAddress}\n\n` +
    `Verify the address and network before sending crypto.`,
    Markup.inlineKeyboard([
        [
            Markup.button.callback(
                '✅ Mark Order Completed',
                `complete_${order.reference}`
            )
        ]
    ])
);
});

 
// Admin starts completing an order
bot.action(/^complete_(GP\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) {
        return ctx.answerCbQuery('Not authorized.', {
            show_alert: true
        });
    }

    const order = orders[ctx.match[1]];

    if (!order || order.status !== 'wallet_received') {
        return ctx.answerCbQuery(
            'This order is not ready for completion.',
            { show_alert: true }
        );
    }

    pendingCompletion.set(ctx.from.id, order.reference);

    await ctx.answerCbQuery();

    await ctx.reply(
        `📦 Completing order ${order.reference}\n\n` +
        `Crypto: ${order.crypto}\n` +
        `Customer: ${order.firstName}\n\n` +
        `After sending the crypto and obtaining its transaction hash, ` +
        `send the hash in this chat.\n\n` +
        `Send /cancel to cancel this step.`
    );
});

// Admin submits the transaction hash
bot.command('cancel', (ctx) => {
    if (!isAdmin(ctx)) return;

  

    ctx.reply('Order completion step cancelled.');
});

bot.on('text', async (ctx, next) => {
    if (!isAdmin(ctx)) return next();

    const reference = pendingCompletion.get(ctx.from.id);

    if (!reference) return next();

    const hash = ctx.message.text.trim();

    if (hash.startsWith('/')) return next();

    if (hash.length < 10 || hash.length > 200) {
        return ctx.reply(
            'That transaction hash looks too short or too long. ' +
            'Please check it and try again, or send /cancel.'
        );
    }

    const order = orders[reference];

    if (!order || order.status !== 'wallet_received') {
        pendingCompletion.delete(ctx.from.id);
        return ctx.reply('This order is no longer awaiting completion.');
    }
const duplicateHash = Object.entries(orders).some(
  ([ref, item]) =>
    ref !== reference &&
    item.transactionHash &&
    item.transactionHash.toLowerCase() === hash.toLowerCase()
);

if (duplicateHash) {
  return ctx.reply(
    '❌ This transaction hash has already been used for another order.'
  );
}
 order.transactionHash = hash;
order.status = 'verification_pending';

saveOrders();
pendingCompletion.delete(ctx.from.id);

try {
   const result =
    order.crypto === 'ROBINHOOD_ETH'
        ? await verifyRobinhoodTransaction(order, hash)
        : order.crypto === 'BNB'
        ? await verifyBnbTransaction(order, hash)
        : order.crypto === 'SOL'
        ? await verifySolanaTransaction(order, hash)
        : await verifyEthereumTransaction(order, hash);

    if (!result.verified) {
        saveOrders();

        return ctx.reply(
            `⏳ Transaction received for ${reference}.\n\n` +
            `Verification status: Pending\n` +
            `Reason: ${result.reason}\n\n` +
            `The order has NOT been marked completed.`
        );
    }

    order.status = 'completed';
    order.completedAt = new Date().toISOString();

    saveOrders();

    await ctx.reply(
        `✅ Transaction verified!\n\n` +
        `Order: ${reference}\n` +
        `Network: ${order.network || 'the selected network'}\n` +
        `Confirmations: ${result.confirmations}\n` +
        `Status: COMPLETED`
    );

    await bot.telegram.sendMessage(
        order.userId,
        `✅ Your Gas Plug order ${reference} has been completed!\n\n` +
        `Your transaction has been verified on ${order.network || 'the selected network'}.\n` +
        `Transaction hash: ${hash}`
    );

} catch (error) {
    console.error('Transaction verification error:', error);

    order.status = 'verification_pending';
    saveOrders();

    await ctx.reply(
        `⚠️ Unable to verify transaction ${reference} right now.\n\n` +
        `The order remains pending. Please check again later.`
    );
}

   
});
// Admin command to retry Ethereum transaction verification
bot.command('verify', async (ctx) => {
    if (String(ctx.from.id) !== String(ADMIN_ID)) {
        return ctx.reply('🔴 You are not authorized to use this command.');
    }

    const reference = ctx.message.text.split(/\s+/)[1];

    if (!reference) {
        return ctx.reply('Please provide an order reference.\n\nExample: /verify GP123456');
    }

    const order = orders[reference];

    if (!order) {
        return ctx.reply('❌ Order not found.');
    }

    if (order.status !== 'verification_pending') {
        return ctx.reply(`This order is not awaiting verification. Current status: ${order.status}`);
    }

    if (!order.transactionHash) {
        return ctx.reply('❌ No transaction hash saved for this order.');
    }

{   if (!['ETH', 'ROBINHOOD_ETH', 'BNB', 'SOL'].includes(order.crypto))    {
    return ctx.reply('This command supports Ethereum, Robinhood Chain, BNB Chain and Solana.');
}
    } 

    try {
       const networkName =
    order.crypto === 'ROBINHOOD_ETH'
        ? 'Robinhood Chain'
        : order.crypto === 'BNB'
        ? 'BNB Chain'
        : order.crypto === 'SOL'
        ? 'Solana'
        : 'Ethereum Mainnet';

await ctx.reply(`🔍 Checking transaction on ${networkName}...`);

const result =
    order.crypto === 'ROBINHOOD_ETH'
        ? await verifyRobinhoodTransaction(order, order.transactionHash)
        : order.crypto === 'BNB'
        ? await verifyBnbTransaction(order, order.transactionHash)
        : order.crypto === 'SOL'
        ? await verifySolanaTransaction(order, order.transactionHash)
        : await verifyEthereumTransaction(order, order.transactionHash);

        if (!result.verified) {
            return ctx.reply(
                `⏳ Verification still pending.\nReason: ${result.reason}`
            );
        }

        order.status = 'completed';
        order.completedAt = new Date().toISOString();

        saveOrders();

        await ctx.reply(
            `✅ Transaction verified!\n\n` +
            `Order: ${reference}\n` +
            `Confirmations: ${result.confirmations}\n` +
            `Status: COMPLETED`
        );

        await bot.telegram.sendMessage(
            order.userId,
            `✅ Your Gas Plug order ${reference} has been completed!\n\n` +
            `Your transaction has been verified on Ethereum Mainnet.\n` +
            `Transaction hash: ${order.transactionHash}`
        );

    } catch (error) {
        console.error('Retry verification error:', error);

        await ctx.reply(
            '⚠️ Unable to verify this transaction right now. The order remains pending.'
        );
    }
});
// Admin command to view recent orders
bot.command('orders', async (ctx) => {
    if (String(ctx.from.id) !== String(ADMIN_ID)) {
        return ctx.reply('⛔ You are not authorized to use this command.');
    }

    const orderList = Object.values(orders);

    if (orderList.length === 0) {
        return ctx.reply('No orders found yet.');
    }

    const recentOrders = orderList.slice(-10).reverse();

    let message = '📋 GAS PLUG RECENT ORDERS\n\n';

    recentOrders.forEach((order) => {
        message +=
            `Order: ${order.reference}\n` +
            `Crypto: ${order.crypto}\n` +
            `Network: ${order.network || 'Unknown'}\n` +
            `Amount: $${order.amount}\n` +
            `Status: ${order.status}\n\n`;
    });

    await ctx.reply(message);
});

// Admin command to view pending orders
bot.command('pending', (ctx) => {
    if (!isAdmin(ctx)) {
        return ctx.reply('⛔ Admin access only.');
    }

    const pendingOrders = Object.values(orders).filter(
        order => !['completed', 'rejected'].includes(order.status)
    );

    if (pendingOrders.length === 0) {
        return ctx.reply('No pending orders right now.');
    }

    const summary = pendingOrders.map(order =>
        `${order.reference} | ${order.crypto} | $${order.amount} | ${formatNaira(order.nairaAmount)} | ${order.status}`
    ).join('\n\n');

    ctx.reply('⏳ PENDING ORDERS\n\n' + summary);
});


// Admin command to view completed orders
bot.command('completed', (ctx) => {
    if (!isAdmin(ctx)) {
        return ctx.reply('⛔ Admin access only.');
    }

    const completedOrders = Object.values(orders).filter(
        order => order.status === 'completed'
    );

    if (completedOrders.length === 0) {
        return ctx.reply('No completed orders yet.');
    }

    const summary = completedOrders.map(order =>
        `${order.reference} | ${order.crypto} | $${order.amount} | ${formatNaira(order.nairaAmount)}`
    ).join('\n\n');

    ctx.reply('✅ COMPLETED ORDERS\n\n' + summary);
});
// Start bot
bot.launch()
    .then(() => console.log('Gas Plug bot is running!'))
    .catch(error => console.error('Bot error:', error));

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));