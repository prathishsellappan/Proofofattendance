const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Configuration
const RPC_URL = process.env.RPC_URL || "http://127.0.0.1:8545";
const PRIVATE_KEY = process.env.PRIVATE_KEY; // Admin/Relayer key
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS;

if (!PRIVATE_KEY || !CONTRACT_ADDRESS) {
    console.error("Missing PRIVATE_KEY or CONTRACT_ADDRESS in .env");
    // process.exit(1); // Don't exit hard in dev if not set yet
}

// ABI Loading
const artifactPath = path.resolve(__dirname, '../contracts/out/AttendanceBadge.sol/AttendanceBadge.json');
let contractABI = [];
try {
    const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
    contractABI = artifact.abi;
} catch (error) {
    console.error("Failed to load contract artifact:", error.message);
}

// Provider & Signer
const provider = new ethers.JsonRpcProvider(RPC_URL);
const wallet = PRIVATE_KEY ? new ethers.Wallet(PRIVATE_KEY, provider) : null;
const contract = (wallet && contractABI.length) ? new ethers.Contract(CONTRACT_ADDRESS, contractABI, wallet) : null;

async function createEventOnChain(eventId, organizerAddress, name) {
    if (!contract) throw new Error("Contract not initialized");
    console.log(`Syncing CreateEvent: ${eventId}, ${organizerAddress}, ${name}`);
    const tx = await contract.createEvent(eventId, organizerAddress, name);
    await tx.wait();
    console.log(`Event ${eventId} created on-chain. Tx: ${tx.hash}`);
    return tx.hash;
}

async function registerStudentsOnChain(eventId, studentWallets) {
    if (!contract) throw new Error("Contract not initialized");
    console.log(`Syncing RegisterStudents for Event ${eventId}: ${studentWallets.length} students`);
    // Batch in chunks if too large, but for demo simple array is fine
    const tx = await contract.registerStudents(eventId, studentWallets);
    await tx.wait();
    console.log(`Students registered for Event ${eventId}. Tx: ${tx.hash}`);
    return tx.hash;
}

module.exports = {
    createEventOnChain,
    registerStudentsOnChain
};
