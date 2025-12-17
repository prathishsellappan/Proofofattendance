// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

contract AttendanceBadge is ERC721URIStorage, Ownable {
    using ECDSA for bytes32;

    struct Event {
        address organizer;
        bool isActive;
        string name; // Optional: Store name on-chain for easy verification
    }

    // eventId => Event
    mapping(uint256 => Event) public events;
    
    // eventId => wallet => isRegistered
    mapping(uint256 => mapping(address => bool)) public registeredWallets;
    
    // eventId => wallet => hasClaimed
    mapping(uint256 => mapping(address => bool)) public hasClaimed;

    // tokenId => eventId
    mapping(uint256 => uint256) public badgeEventId;

    uint256 private _nextTokenId;

    event EventCreated(uint256 indexed eventId, address indexed organizer, string name);
    event StudentRegistered(uint256 indexed eventId, address indexed student);
    event BadgeClaimed(uint256 indexed eventId, uint256 indexed tokenId, address indexed student);

    constructor() ERC721("AttendanceBadge", "ATBD") Ownable(msg.sender) {}

    // --- Admin Functions ---

    function createEvent(uint256 eventId, address organizer, string memory name) external onlyOwner {
        require(events[eventId].organizer == address(0), "Event already exists");
        events[eventId] = Event({
            organizer: organizer,
            isActive: true,
            name: name
        });
        emit EventCreated(eventId, organizer, name);
    }

    function registerStudents(uint256 eventId, address[] calldata students) external onlyOwner {
        require(events[eventId].organizer != address(0), "Event does not exist");
        for (uint256 i = 0; i < students.length; i++) {
            registeredWallets[eventId][students[i]] = true;
            emit StudentRegistered(eventId, students[i]);
        }
    }

    // --- User Functions ---

    function claimBadge(
        uint256 eventId,
        uint256 expiry,
        bytes calldata signature,
        string calldata tokenURI
    ) external {
        require(events[eventId].isActive, "Event not active");
        require(block.timestamp <= expiry, "Signature expired");
        require(registeredWallets[eventId][msg.sender], "Student not registered");
        require(!hasClaimed[eventId][msg.sender], "Badge already claimed");

        // Verify signature
        // The organizer signs: keccak256(abi.encodePacked(eventId, expiry))
        bytes32 hash = keccak256(abi.encodePacked(eventId, expiry));
        bytes32 ethSignedMessageHash = MessageHashUtils.toEthSignedMessageHash(hash);
        address signer = ECDSA.recover(ethSignedMessageHash, signature);

        require(signer == events[eventId].organizer, "Invalid signature");

        // Mint badge
        uint256 tokenId = _nextTokenId++;
        _mint(msg.sender, tokenId);
        _setTokenURI(tokenId, tokenURI);

        badgeEventId[tokenId] = eventId;
        hasClaimed[eventId][msg.sender] = true;

        emit BadgeClaimed(eventId, tokenId, msg.sender);
    }

    // --- Soulbound Logic ---

    function transferFrom(address, address, uint256) public pure override(ERC721, IERC721) {
        revert("Soulbound: Transfer not allowed");
    }



    function safeTransferFrom(address, address, uint256, bytes memory) public pure override(ERC721, IERC721) {
        revert("Soulbound: Transfer not allowed");
    }
}
