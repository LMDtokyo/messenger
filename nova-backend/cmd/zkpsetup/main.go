package main

import (
	"fmt"
	"os"

	"github.com/novamsg/backend/pkg/zkp"
)

func main() {
	pkPath := "keys/zkp_pk.bin"
	vkPath := "keys/zkp_vk.bin"

	if len(os.Args) > 2 {
		pkPath = os.Args[1]
		vkPath = os.Args[2]
	}

	fmt.Println("running trusted setup...")
	if err := zkp.RunTrustedSetup(pkPath, vkPath); err != nil {
		fmt.Fprintf(os.Stderr, "trusted setup failed: %v\n", err)
		os.Exit(1)
	}
	fmt.Printf("proving key:  %s\n", pkPath)
	fmt.Printf("verifying key: %s\n", vkPath)
}
