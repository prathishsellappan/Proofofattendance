// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/AttendanceBadge.sol";

contract DeployBadge is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        
        vm.startBroadcast(deployerPrivateKey);

        AttendanceBadge badge = new AttendanceBadge();
        
        vm.stopBroadcast();
        
        console.log("AttendanceBadge deployed to:", address(badge));
    }
}
