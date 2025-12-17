export const ANVIL_CHAIN_ID = '0x7a69'; // 31337
export const ANVIL_RPC = 'http://127.0.0.1:8545';

export async function switchToAnvil() {
    if (!window.ethereum) return;

    try {
        await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: ANVIL_CHAIN_ID }],
        });
    } catch (switchError) {
        // This error code indicates that the chain has not been added to MetaMask.
        if (switchError.code === 4902) {
            try {
                await window.ethereum.request({
                    method: 'wallet_addEthereumChain',
                    params: [
                        {
                            chainId: ANVIL_CHAIN_ID,
                            chainName: 'Anvil Localhost',
                            rpcUrls: [ANVIL_RPC],
                            nativeCurrency: {
                                name: 'Anvil ETH',
                                symbol: 'ETH',
                                decimals: 18,
                            },
                        },
                    ],
                });
            } catch (addError) {
                console.error("Failed to add Anvil network", addError);
            }
        } else {
            console.error("Failed to switch to Anvil", switchError);
        }
    }
}
