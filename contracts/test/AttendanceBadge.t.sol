// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/AttendanceBadge.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

contract AttendanceBadgeTest is Test {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    AttendanceBadge public badge;
    address public owner;
    address public organizer;
    uint256 public organizerPrivateKey;
    address public student;
    uint256 public studentPrivateKey;
    
    uint256 public eventId = 1;
    string public tokenURI = "ipfs://QmTest";

    function setUp() public {
        owner = address(this);
        (organizer, organizerPrivateKey) = makeAddrAndKey("organizer");
        (student, studentPrivateKey) = makeAddrAndKey("student");

        badge = new AttendanceBadge();
    }

    function test_CreateEvent() public {
        badge.createEvent(eventId, organizer, "Test Event");
        (address _organizer, bool _isActive, string memory _name) = badge.events(eventId);
        assertEq(_organizer, organizer);
        assertTrue(_isActive);
        assertEq(_name, "Test Event");
    }

    function test_RegisterStudents() public {
        badge.createEvent(eventId, organizer, "Test Event");
        address[] memory students = new address[](1);
        students[0] = student;
        
        badge.registerStudents(eventId, students);
        
        assertTrue(badge.registeredWallets(eventId, student));
    }

    function test_ClaimBadge_ValidSignature() public {
        // Setup
        badge.createEvent(eventId, organizer, "Test Event");
        address[] memory students = new address[](1);
        students[0] = student;
        badge.registerStudents(eventId, students);

        // Sign
        uint256 expiry = block.timestamp + 1000;
        bytes32 hash = keccak256(abi.encodePacked(eventId, expiry));
        bytes32 ethSignedMessageHash = MessageHashUtils.toEthSignedMessageHash(hash);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(organizerPrivateKey, ethSignedMessageHash);
        bytes memory signature = abi.encodePacked(r, s, v);

        // Claim
        vm.prank(student);
        badge.claimBadge(eventId, expiry, signature, tokenURI);

        // Verify
        assertEq(badge.ownerOf(0), student);
        assertEq(badge.tokenURI(0), tokenURI);
        assertTrue(badge.hasClaimed(eventId, student));
    }

    function test_ClaimBadge_ExpiredSignature() public {
        badge.createEvent(eventId, organizer, "Test Event");
        address[] memory students = new address[](1);
        students[0] = student;
        badge.registerStudents(eventId, students);

        uint256 expiry = block.timestamp - 1; // Expired
        bytes32 hash = keccak256(abi.encodePacked(eventId, expiry));
        bytes32 ethSignedMessageHash = MessageHashUtils.toEthSignedMessageHash(hash);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(organizerPrivateKey, ethSignedMessageHash);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.prank(student);
        vm.expectRevert("Signature expired");
        badge.claimBadge(eventId, expiry, signature, tokenURI);
    }

    function test_ClaimBadge_InvalidSignature() public {
        badge.createEvent(eventId, organizer, "Test Event");
        address[] memory students = new address[](1);
        students[0] = student;
        badge.registerStudents(eventId, students);

        uint256 expiry = block.timestamp + 1000;
        // Sign with WRONG key (student's key instead of organizer)
        bytes32 hash = keccak256(abi.encodePacked(eventId, expiry));
        bytes32 ethSignedMessageHash = MessageHashUtils.toEthSignedMessageHash(hash);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(studentPrivateKey, ethSignedMessageHash);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.prank(student);
        vm.expectRevert("Invalid signature");
        badge.claimBadge(eventId, expiry, signature, tokenURI);
    }

    function test_Soulbound_TransferReverts() public {
          // Setup
        badge.createEvent(eventId, organizer, "Test Event");
        address[] memory students = new address[](1);
        students[0] = student;
        badge.registerStudents(eventId, students);

        // Mint first
        uint256 expiry = block.timestamp + 1000;
        bytes32 hash = keccak256(abi.encodePacked(eventId, expiry));
        bytes32 ethSignedMessageHash = MessageHashUtils.toEthSignedMessageHash(hash);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(organizerPrivateKey, ethSignedMessageHash);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.prank(student);
        badge.claimBadge(eventId, expiry, signature, tokenURI);

        // Try transfer
        address other = makeAddr("other");
        vm.prank(student);
        vm.expectRevert("Soulbound: Transfer not allowed");
        badge.transferFrom(student, other, 0);
    }
}
