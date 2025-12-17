import React, { useState } from 'react';
import { ethers } from 'ethers';
import AttendanceBadgeABI from '../abis/AttendanceBadge.json';

const DEFAULT_CONTRACT = import.meta.env.VITE_CONTRACT_ADDRESS || "0x5fbdb2315678afecb367f032d93f642f64180aa3";

function VerificationPage() {
    const [contractAddress, setContractAddress] = useState(DEFAULT_CONTRACT);
    const [tokenId, setTokenId] = useState('');
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const verify = async () => {
        try {
            setLoading(true);
            setError('');
            setResult(null);

            // Connect to Anvil RPC directly for verification (public view)
            const provider = new ethers.JsonRpcProvider("http://localhost:8545");
            const contract = new ethers.Contract(contractAddress, AttendanceBadgeABI.abi, provider);

            const owner = await contract.ownerOf(tokenId);
            const uri = await contract.tokenURI(tokenId);
            const eventId = await contract.badgeEventId(tokenId);

            // Fetch event details from contract
            const eventDetails = await contract.events(eventId);

            setResult({
                owner,
                uri,
                eventId: eventId.toString(),
                eventName: eventDetails.name,
                organizer: eventDetails.organizer,
                active: eventDetails.isActive
            });
        } catch (e) {
            console.error(e);
            setError("Verification failed: " + (e.reason || e.message));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-2xl mx-auto p-6">
            <h2 className="text-3xl font-bold mb-6 text-center text-gray-800">Badge Verification</h2>

            <div className="bg-white p-6 rounded-lg shadow-md mb-6">
                <label className="block mb-2 font-medium">Contract Address</label>
                <input
                    className="border p-2 w-full mb-4 rounded"
                    value={contractAddress}
                    onChange={e => setContractAddress(e.target.value)}
                />

                <label className="block mb-2 font-medium">Token ID</label>
                <input
                    className="border p-2 w-full mb-4 rounded"
                    placeholder="e.g. 0"
                    value={tokenId}
                    onChange={e => setTokenId(e.target.value)}
                />

                <button
                    onClick={verify}
                    disabled={loading}
                    className="bg-indigo-600 text-white px-6 py-2 rounded w-full hover:bg-indigo-700 transition"
                >
                    {loading ? "Verifying..." : "Verify Badge on Blockchain"}
                </button>
            </div>

            {error && (
                <div className="bg-red-100 text-red-700 p-4 rounded mb-6">
                    {error}
                </div>
            )}

            {result && (
                <div className="bg-green-50 text-green-900 p-6 rounded-lg border border-green-200">
                    <h3 className="text-xl font-bold mb-4 flex items-center">
                        <span className="text-2xl mr-2">✅</span> Valid Badge Found
                    </h3>
                    <div className="space-y-2">
                        <p><span className="font-bold">Student Wallet:</span> <span className="font-mono text-sm">{result.owner}</span></p>
                        <p><span className="font-bold">Event Name:</span> {result.eventName}</p>
                        <p><span className="font-bold">Event ID:</span> {result.eventId}</p>
                        <p><span className="font-bold">Organizer:</span> <span className="font-mono text-sm">{result.organizer}</span></p>
                        <p><span className="font-bold">Soulbound:</span> Yes (Non-transferable)</p>
                        {/* <p><span className="font-bold">Metadata:</span> <a href={result.uri} className="text-blue-600 underline">View URI</a></p> */}
                    </div>
                </div>
            )}
        </div>
    );
}

export default VerificationPage;
