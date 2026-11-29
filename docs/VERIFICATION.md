# Verification

This file states what a verified spec means. Read it when you check a spec or read the doctor output. Do not read it when you only write a spec. Follow the spec template instead.

A spec is verified when it is Done and it names implementation files that exist and test files that exist. Doctor counts it in the Info specs verified line.

Doctor checks four things for a Done spec. The Status is Done. The Implementation section lists at least one file that exists. The Tests section lists at least one file that exists. Each listed test file names the code it tests.

Doctor cannot check that the code does what the spec says. It cannot check that a test proves the right thing. It only checks that the named files exist and that the test file names the code. A human or a review still has to read the code and the test.
