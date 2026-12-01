# Copies the scenes and scripts from the repository into /tmp/outlore-demo without touching the running app. Run from the repository root.
K=documentation/readme/recording; D=/tmp/outlore-demo
cp $K/*.sh $K/*.py $D/scripts/ && cp $K/scenes/*.py $D/scenes/ && cp $K/demo.base.json $D/
